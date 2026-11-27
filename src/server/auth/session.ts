import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { randomToken, sha256 } from "@/server/codes";
import type { Actor } from "./permissions";

export const SESSION_COOKIE = "mt_session";

/** Absolute lifetime per role. Admin sessions are short: they move money. */
const SESSION_TTL_SECONDS: Record<Role, number> = {
  ADMIN: 60 * 60 * 8,
  PARTNER: 60 * 60 * 24,
};

export const LOGIN_PATH: Record<Role, string> = {
  ADMIN: "/admin/login",
  PARTNER: "/partner/login",
};

export const HOME_PATH: Record<Role, string> = {
  ADMIN: "/admin",
  PARTNER: "/partner",
};

async function requestMeta() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { ip: ip?.slice(0, 64) ?? null, userAgent: h.get("user-agent")?.slice(0, 255) ?? null };
}

/** Create a session row and set the cookie. Call from a server action or route handler. */
export async function startSession(user: { id: string; role: Role }): Promise<void> {
  const token = randomToken();
  const ttl = SESSION_TTL_SECONDS[user.role];
  const meta = await requestMeta();

  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + ttl * 1000),
      ...meta,
    },
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttl,
  });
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
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.user.status !== "ACTIVE") return null;

  return {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
    email: session.user.email,
    name: session.user.name,
    partnerId: session.user.partner?.id ?? null,
    partnerCode: session.user.partner?.code ?? null,
    companyName: session.user.partner?.companyName ?? null,
  };
});

/**
 * Gate a page or action to one role. Unauthenticated visitors go to that
 * role's login; someone signed in with another role goes to their own home.
 */
export async function requireRole(role: Role): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(LOGIN_PATH[role]);
  if (actor.role !== role) redirect(HOME_PATH[actor.role]);
  if (role === "PARTNER" && !actor.partnerId) redirect(LOGIN_PATH.PARTNER);
  return actor;
}

export const requireAdmin = () => requireRole("ADMIN");
export const requirePartner = () => requireRole("PARTNER");

/** For API route handlers, which answer 401 instead of redirecting. */
export async function getAdmin(): Promise<Actor | null> {
  const actor = await getActor();
  return actor?.role === "ADMIN" ? actor : null;
}
