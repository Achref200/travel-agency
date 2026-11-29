import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { OPERATIONS_INBOX, sendEmail } from "@/server/email/send";
import { notificationEmail } from "@/server/email/templates";

type Db = Prisma.TransactionClient | typeof prisma;

export type NotificationInput = {
  kind: string;
  title: string;
  body?: string;
  href?: string;
};

/**
 * Every in-app notification is also emailed to its recipient (their own
 * account address), so the desk and partners see it in the panel and in
 * their mailbox — unless they turned email notifications off.
 *
 * Two exceptions keep mailboxes free of duplicates:
 *  - `email: false` when the event already sends its own, richer email to
 *    that person (a confirmation with the voucher, a statement movement…);
 *  - `skipOpsInbox` when the event already emailed the business inbox
 *    (contact@): a desk account using that address is not mailed twice.
 *
 * Inside a transaction (`db` is a transaction client) nothing is emailed —
 * mail must not leave for a change that may still roll back. The caller
 * sends the copy after commit with emailNotification().
 */
export type NotifyOptions = { email?: boolean; skipOpsInbox?: boolean };

type Recipients = { kind: "users"; ids: string[] } | { kind: "admins" } | { kind: "desk" };

async function recipients(target: Recipients, db: Db) {
  const where =
    target.kind === "users"
      ? { id: { in: target.ids } }
      : { role: target.kind === "admins" ? ("ADMIN" as const) : { in: ["ADMIN" as const, "STAFF" as const] }, status: "ACTIVE" as const };
  return db.user.findMany({ where, select: { id: true, email: true, emailNotifications: true, status: true } });
}

/** Email copy of a notification, sent after commit. */
export async function emailNotification(target: Recipients, n: NotificationInput, options: NotifyOptions = {}): Promise<void> {
  if (options.email === false) return;
  const people = await recipients(target, prisma);
  for (const person of people) {
    if (!person.emailNotifications || person.status !== "ACTIVE") continue;
    if (options.skipOpsInbox && person.email.toLowerCase() === OPERATIONS_INBOX.toLowerCase()) continue;
    await sendEmail(notificationEmail(person.email, n));
  }
}

const inTransaction = (db: Db) => db !== prisma;

export async function notifyUser(userId: string, n: NotificationInput, db: Db = prisma, options: NotifyOptions = {}): Promise<void> {
  await db.notification.create({ data: { userId, ...n } });
  if (!inTransaction(db)) await emailNotification({ kind: "users", ids: [userId] }, n, options);
}

/** Fan out to every active admin so whoever is on duty sees it. */
export async function notifyAdmins(n: NotificationInput, db: Db = prisma, options: NotifyOptions = {}): Promise<void> {
  const admins = await recipients({ kind: "admins" }, db);
  if (admins.length === 0) return;
  await db.notification.createMany({ data: admins.map((a) => ({ userId: a.id, ...n })) });
  if (!inTransaction(db)) await emailNotification({ kind: "admins" }, n, options);
}

/** Fan out to everyone on the desk (admins and staff). */
export async function notifyBackOffice(n: NotificationInput, db: Db = prisma, options: NotifyOptions = {}): Promise<void> {
  const desk = await recipients({ kind: "desk" }, db);
  if (desk.length === 0) return;
  await db.notification.createMany({ data: desk.map((u) => ({ userId: u.id, ...n })) });
  if (!inTransaction(db)) await emailNotification({ kind: "desk" }, n, options);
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
