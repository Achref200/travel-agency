import "server-only";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { DomainError } from "@/server/db";
import { notifyAdmins } from "@/server/notifications";
import { getLoginCutoffHour } from "@/server/settings";
import { approvedSessionEnd } from "./approval-time";
import { assertCan, type Actor } from "./permissions";

/**
 * Marwen approves every partner sign-in. A partner who typed the right
 * password still waits until an admin says yes, so a stolen password alone
 * cannot open the account. Approved sessions end at the daily cutoff.
 */

/** Tell the desk a partner is waiting at the door. Called right after the pending session is created. */
export async function announceSignInRequest(sessionId: string): Promise<void> {
  const s = await prisma.session.findUnique({ where: { id: sessionId }, include: { user: { include: { partner: { select: { companyName: true, code: true } } } } } });
  if (!s) return;
  const who = s.user.partner ? `${s.user.partner.companyName} (${s.user.partner.code})` : s.user.email;
  await audit({ actor: { userId: s.userId, role: s.user.role }, action: "auth.login_requested", entity: "Session", entityId: s.id, data: { ip: s.ip }, ip: s.ip });
  await notifyAdmins({
    kind: "login.requested",
    title: `Sign-in request: ${who}`,
    body: `${s.user.email} is waiting for your approval${s.ip ? ` (IP ${s.ip})` : ""}. The request expires in 15 minutes.`,
    href: "/admin/sign-in-requests",
  });
}

const pendingWhere = () => ({ approvedAt: null, deniedAt: null, revokedAt: null, expiresAt: { gt: new Date() }, user: { role: "PARTNER" as const } });

export async function listSignInRequests(actor: Actor) {
  assertCan(actor, "partners.approveLogin");
  const include = { user: { select: { email: true, name: true, partner: { select: { id: true, companyName: true, code: true } } } } } as const;
  const [pending, recent] = await Promise.all([
    prisma.session.findMany({ where: pendingWhere(), include, orderBy: { createdAt: "asc" } }),
    prisma.session.findMany({
      where: { user: { role: "PARTNER" }, OR: [{ approvedAt: { not: null } }, { deniedAt: { not: null } }] },
      include,
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  return { pending, recent };
}

export const pendingSignInCount = () => prisma.session.count({ where: pendingWhere() });

/** Approve one waiting sign-in. Conditional update: a refused, ended or expired request cannot be approved. */
export async function approveSignIn(actor: Actor, sessionId: string): Promise<{ until: Date }> {
  assertCan(actor, "partners.approveLogin");
  const now = new Date();
  const until = approvedSessionEnd(now, await getLoginCutoffHour());
  const { count } = await prisma.session.updateMany({
    where: { id: sessionId, ...pendingWhere() },
    data: { approvedAt: now, approvedById: actor.userId, expiresAt: until },
  });
  if (count !== 1) throw new DomainError("not_pending", "This sign-in request is no longer waiting (it expired, was answered or was cancelled).");
  await audit({ actor, action: "auth.login_approved", entity: "Session", entityId: sessionId, data: { until: until.toISOString() } });
  return { until };
}

/** Refuse a waiting sign-in, or end an approved one early. */
export async function refuseSignIn(actor: Actor, sessionId: string): Promise<void> {
  assertCan(actor, "partners.approveLogin");
  const now = new Date();
  const { count } = await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null, deniedAt: null, user: { role: "PARTNER" } },
    data: { deniedAt: now, revokedAt: now },
  });
  if (count !== 1) throw new DomainError("not_found", "This sign-in has already ended.");
  await audit({ actor, action: "auth.login_refused", entity: "Session", entityId: sessionId });
}
