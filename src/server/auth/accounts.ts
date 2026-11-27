import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sha256 } from "@/server/codes";
import { audit } from "@/server/audit";
import { sendEmail } from "@/server/email/send";
import { passwordResetEmail } from "@/server/email/templates";
import { burnPasswordCheck, hashPassword, passwordProblem, verifyPassword } from "./password";
import { revokeAllSessions } from "./session";
import { issueUserToken, passwordLink, tokenTtlHours } from "./tokens";
import type { Actor } from "./permissions";

export type LoginResult =
  | { ok: true; user: { id: string; role: Role } }
  | { ok: false; error: "invalid" | "suspended" };

/**
 * Check credentials for one portal. An admin cannot sign in through the
 * partner form and vice versa, so each surface only ever sees its own role.
 * Failures are deliberately indistinguishable (same message, same CPU cost).
 */
export async function verifyLogin(email: string, password: string, portal: Role | readonly Role[], ip: string | null): Promise<LoginResult> {
  const roles: readonly Role[] = Array.isArray(portal) ? portal : [portal as Role];
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });

  if (!user || !roles.includes(user.role) || !user.passwordHash) {
    burnPasswordCheck(password);
    await audit({ actor: null, action: "auth.login_failed", entity: "User", entityId: user?.id, data: { email: normalized, portal: roles.join("|") }, ip });
    return { ok: false, error: "invalid" };
  }
  if (!verifyPassword(password, user.passwordHash)) {
    await audit({ actor: null, action: "auth.login_failed", entity: "User", entityId: user.id, data: { portal: roles.join("|") }, ip });
    return { ok: false, error: "invalid" };
  }
  if (user.status !== "ACTIVE") {
    return { ok: false, error: "suspended" };
  }
  await audit({ actor: { userId: user.id, role: user.role }, action: "auth.login", entity: "User", entityId: user.id, ip });
  return { ok: true, user: { id: user.id, role: user.role } };
}

export type SetPasswordResult =
  | { ok: true; user: { id: string; role: Role } }
  | { ok: false; error: string };

/**
 * Consume a set-password / reset link. The conditional update is the
 * single-use guarantee: two tabs submitting the same link cannot both win.
 */
export async function setPasswordWithToken(token: string, password: string): Promise<SetPasswordResult> {
  const row = await prisma.userToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!row || row.usedAt || row.expiresAt <= new Date() || row.user.status !== "ACTIVE") {
    return { ok: false, error: "This link is invalid or has expired. Request a new one." };
  }
  const problem = passwordProblem(password, row.user.email);
  if (problem) return { ok: false, error: problem };

  const consumed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.userToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) return false;
    await tx.user.update({
      where: { id: row.userId },
      data: { passwordHash: hashPassword(password), passwordChangedAt: new Date() },
    });
    await audit(
      { actor: { userId: row.userId, role: row.user.role }, action: `auth.${row.purpose.toLowerCase()}`, entity: "User", entityId: row.userId },
      tx,
    );
    return true;
  });
  if (!consumed) return { ok: false, error: "This link has already been used." };

  // A reset means the old password may be known to someone else.
  await revokeAllSessions(row.userId);
  return { ok: true, user: { id: row.userId, role: row.user.role } };
}

/**
 * Always behaves the same whether or not the email exists, so the form
 * cannot be used to discover which addresses have accounts.
 */
export async function requestPasswordReset(email: string, ip: string | null): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || user.status !== "ACTIVE" || user.role !== "PARTNER") return;

  const token = await issueUserToken(user.id, "RESET_PASSWORD");
  await sendEmail(passwordResetEmail(user.email, user.name, passwordLink(token), tokenTtlHours("RESET_PASSWORD")));
  await audit({ actor: null, action: "auth.reset_requested", entity: "User", entityId: user.id, ip });
}

export async function changePassword(actor: Actor, current: string, next: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
  if (!verifyPassword(current, user.passwordHash)) return { ok: false, error: "Your current password is incorrect." };
  const problem = passwordProblem(next, user.email);
  if (problem) return { ok: false, error: problem };
  if (verifyPassword(next, user.passwordHash)) return { ok: false, error: "Choose a password you have not used here." };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(next), passwordChangedAt: new Date() },
  });
  const revoked = await revokeAllSessions(user.id, actor.sessionId);
  await audit({ actor, action: "auth.password_changed", entity: "User", entityId: user.id, data: { otherSessionsRevoked: revoked } });
  return { ok: true };
}

/** Create or update an admin (CLI and bootstrap). */
export async function upsertAdmin(email: string, password: string, name = "Administrator", resetPassword = false) {
  const normalized = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalized } });
  if (existing && existing.role !== "ADMIN") throw new Error(`${normalized} belongs to a ${existing.role} account`);
  if (existing && !resetPassword) return existing;
  return prisma.user.upsert({
    where: { email: normalized },
    update: { passwordHash: hashPassword(password), passwordChangedAt: new Date(), name },
    create: { email: normalized, name, role: "ADMIN", passwordHash: hashPassword(password), passwordChangedAt: new Date() },
  });
}
