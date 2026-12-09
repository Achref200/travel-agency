import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { randomToken, sha256 } from "@/server/codes";
import { can, isBackOffice, type Actor, type Permission } from "./permissions";
import { PENDING_TTL_MS, sessionState, type SessionState } from "./approval-time";

export const SESSION_COOKIE = "mt_session";

/** Absolute lifetime per role. Back-office sessions are short: they move money. */
const SESSION_TTL_SECONDS: Record<Role, number> = {
  ADMIN: 60 * 60 * 8,
  STAFF: 60 * 60 * 10,
  PARTNER: 60 * 60 * 24,
};

export const LOGIN_PATH: Record<Role, string> = {
  ADMIN: "/admin/login",
  STAFF: "/admin/login",
  PARTNER: "/partner/login",
};

export const HOME_PATH: Record<Role, string> = {
  ADMIN: "/admin",
  STAFF: "/admin",
  PARTNER: "/partner",
};

async function requestMeta() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { ip: ip?.slice(0, 64) ?? null, userAgent: h.get("user-agent")?.slice(0, 255) ?? null };
}

/** Partner sign-ins wait for Marwen's approval (see approval-time.ts). */
export const needsApproval = (role: Role) => role === "PARTNER";

/**
 * Create a session row and set the cookie. Call from a server action or route
 * handler. A partner session starts pending: it expires after 15 minutes
 * unless an admin approves it, which moves its end to the daily cutoff.
 * Returns the session id (used to notify the admins of a partner request).
 */
export async function startSession(user: { id: string; role: Role }): Promise<string> {
  const token = randomToken();
  const ttl = SESSION_TTL_SECONDS[user.role];
  const meta = await requestMeta();
  const now = new Date();
  const pending = needsApproval(user.role);

  const session = await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(now.getTime() + (pending ? PENDING_TTL_MS : ttl * 1000)),
      approvedAt: pending ? null : now,
      ...meta,
    },
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // The cookie only carries the token; the server decides whether the
    // session is usable (pending, approved until the cutoff, refused…).
    maxAge: ttl,
  });
  return session.id;
}

/** Revoke the current session (server-side, so a copied cookie dies too). */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  store.delete(SESSION_COOKIE);
}

/** Revoke every session of a user, e.g. after a password change or suspension. */
export async function revokeAllSessions(userId: string, exceptSessionId?: string): Promise<number> {
  const { count } = await prisma.session.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });
  return count;
}

/** The signed-in actor for this request, or null. Memoised per request. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: { include: { partner: { select: { id: true, code: true, companyName: true } } } },
    },
  });
  if (!session || session.user.status !== "ACTIVE") return null;
  if (sessionState(session, needsApproval(session.user.role), new Date()) !== "active") return null;

  return {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
    email: session.user.email,
    name: session.user.name,
    partnerId: session.user.partner?.id ?? null,
    partnerCode: session.user.partner?.code ?? null,
    companyName: session.user.partner?.companyName ?? null,
    theme: session.user.theme ?? "LIGHT",
    locale: session.user.locale ?? "en",
    emailNotifications: session.user.emailNotifications ?? true,
  };
});

/**
 * Gate a page or action to the partner space. Visitors go to the partner
 * sign-in; back-office users go to their own home.
 */
export async function requirePartner(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect((await currentSignIn())?.state === "pending" ? WAITING_PATH : LOGIN_PATH.PARTNER);
  if (actor.role !== "PARTNER" || !actor.partnerId) redirect(HOME_PATH[actor.role]);
  return actor;
}

/**
 * Gate to the back office (admins and staff). Pass a permission for screens
 * only some back-office roles may use; someone without it is sent to the
 * dashboard with an explanation (the menu already hides those screens).
 */
export async function requireBackOffice(permission?: Permission): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(LOGIN_PATH.ADMIN);
  if (!isBackOffice(actor.role)) redirect(HOME_PATH[actor.role]);
  if (permission && !can(actor, permission)) redirect("/admin?denied=1");
  return actor;
}

export const WAITING_PATH = "/partner/waiting";

export type SignInStatus = { state: SessionState; requestedAt: Date; ip: string | null; userAgent: string | null; email: string };

/**
 * The browser's own sign-in, whatever its state — for the waiting page,
 * which must tell a pending request from a refused or expired one.
 */
export async function currentSignIn(): Promise<SignInStatus | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { select: { role: true, email: true, status: true } } } });
  if (!session || session.user.status !== "ACTIVE") return null;
  return {
    state: sessionState(session, needsApproval(session.user.role), new Date()),
    requestedAt: session.createdAt,
    ip: session.ip,
    userAgent: session.userAgent,
    email: session.user.email,
  };
}

/** For API route handlers, which answer 401 instead of redirecting. */
export async function getBackOffice(): Promise<Actor | null> {
  const actor = await getActor();
  return actor && isBackOffice(actor.role) ? actor : null;
}
