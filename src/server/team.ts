import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { DomainError } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import { staffInviteEmail } from "@/server/email/templates";
import { assertCan, type Actor, type BackOfficeRole } from "@/server/auth/permissions";
import { revokeAllSessions } from "@/server/auth/session";
import { issueUserToken, passwordLink, tokenTtlHours } from "@/server/auth/tokens";

/** Marwen's own people: admins and staff. Partners are managed elsewhere. */
export async function listTeam(actor: Actor) {
  assertCan(actor, "team.manage");
  const users = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "STAFF"] } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true, email: true, name: true, role: true, status: true, lastLoginAt: true, createdAt: true, passwordHash: true },
  });
  return users.map(({ passwordHash, ...u }) => ({ ...u, activated: Boolean(passwordHash) }));
}

export const inviteSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(160),
  role: z.enum(["ADMIN", "STAFF"]),
});

/** Create a back-office account without a password and email a set-password link. */
export async function inviteMember(actor: Actor, input: z.input<typeof inviteSchema>): Promise<{ emailSent: boolean }> {
  assertCan(actor, "team.manage");
  const data = inviteSchema.parse(input);
  if (await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
    throw new DomainError("email_taken", "An account with this email already exists.");
  }
  const user = await prisma.user.create({ data: { email: data.email, name: data.name, role: data.role } });
  await audit({ actor, action: "team.invited", entity: "User", entityId: user.id, data: { role: data.role } });
  return { emailSent: await sendInvite(user.id, user.email, user.name, data.role) };
}

async function sendInvite(userId: string, email: string, name: string, role: BackOfficeRole): Promise<boolean> {
  const token = await issueUserToken(userId, "SET_PASSWORD");
  const result = await sendEmail(staffInviteEmail(email, name, role, passwordLink(token, role), tokenTtlHours("SET_PASSWORD")));
  return result.ok;
}

export async function resendInvite(actor: Actor, userId: string): Promise<boolean> {
  assertCan(actor, "team.manage");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role === "PARTNER") throw new DomainError("not_team", "Partners are invited from the partner page.");
  if (user.passwordHash) throw new DomainError("already_active", "This person already set a password.");
  const sent = await sendInvite(user.id, user.email, user.name, user.role);
  await audit({ actor, action: "team.invite_resent", entity: "User", entityId: userId, data: { sent } });
  return sent;
}

/**
 * Suspend or reactivate a team member. You cannot suspend yourself, and the
 * last active admin cannot be suspended — the platform would lose its owner.
 */
export async function setMemberSuspended(actor: Actor, userId: string, suspended: boolean) {
  assertCan(actor, "team.manage");
  if (userId === actor.userId) throw new DomainError("self", "You cannot suspend your own account.");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role === "PARTNER") throw new DomainError("not_team", "Partners are suspended from the partner page.");
  if (suspended && user.role === "ADMIN") {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    if (activeAdmins <= 1) throw new DomainError("last_admin", "This is the last active administrator.");
  }
  await prisma.user.update({ where: { id: userId }, data: { status: suspended ? "SUSPENDED" : "ACTIVE" } });
  if (suspended) await revokeAllSessions(userId);
  await audit({ actor, action: suspended ? "team.suspended" : "team.reactivated", entity: "User", entityId: userId });
}

/**
 * Promote staff to administrator or the reverse. Not on yourself (no
 * accidental self-demotion), and the last active administrator stays one.
 * Open sessions are revoked so the new permissions apply immediately.
 */
export async function setMemberRole(actor: Actor, userId: string, role: BackOfficeRole) {
  assertCan(actor, "team.manage");
  if (userId === actor.userId) throw new DomainError("self", "You cannot change your own role.");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role === "PARTNER") throw new DomainError("not_team", "Partners do not have a back-office role.");
  if (user.role === role) return;
  if (user.role === "ADMIN" && user.status === "ACTIVE") {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    if (activeAdmins <= 1) throw new DomainError("last_admin", "This is the last active administrator.");
  }
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await revokeAllSessions(userId);
  await audit({ actor, action: "team.role_changed", entity: "User", entityId: userId, data: { from: user.role, to: role } });
}
