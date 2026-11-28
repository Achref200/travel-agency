import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

export type NotificationInput = {
  kind: string;
  title: string;
  body?: string;
  href?: string;
};

export async function notifyUser(userId: string, n: NotificationInput, db: Db = prisma): Promise<void> {
  await db.notification.create({ data: { userId, ...n } });
}

/** Fan out to every active admin so whoever is on duty sees it. */
export async function notifyAdmins(n: NotificationInput, db: Db = prisma): Promise<void> {
  const admins = await db.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });
  if (admins.length === 0) return;
  await db.notification.createMany({ data: admins.map((a) => ({ userId: a.id, ...n })) });
}

/** Fan out to everyone on the desk (admins and staff). */
export async function notifyBackOffice(n: NotificationInput, db: Db = prisma): Promise<void> {
  const desk = await db.user.findMany({
    where: { role: { in: ["ADMIN", "STAFF"] }, status: "ACTIVE" },
    select: { id: true },
  });
  if (desk.length === 0) return;
  await db.notification.createMany({ data: desk.map((u) => ({ userId: u.id, ...n })) });
}

export async function unreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export async function listNotifications(userId: string, take = 50) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function markAllRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
