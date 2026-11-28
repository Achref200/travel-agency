import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActor } from "@/server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Polled by the app bar (every ~20 s while the tab is visible) — the
 * "live" notification feed. One indexed count + the latest few rows.
 */
export async function GET() {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [unread, items] = await Promise.all([
    prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
    prisma.notification.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, title: true, body: true, href: true, readAt: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({ unread, items }, { headers: { "Cache-Control": "private, no-store" } });
}
