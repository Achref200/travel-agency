import "server-only";
import type { Role, TokenPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { randomToken, sha256 } from "@/server/codes";
import { absoluteUrl } from "@/config/site";

const TTL_HOURS: Record<TokenPurpose, number> = {
  SET_PASSWORD: 72,
  RESET_PASSWORD: 1,
};

/**
 * Issue a single-use link token. Older unused tokens of the same purpose are
 * invalidated so only the latest emailed link works.
 */
export async function issueUserToken(userId: string, purpose: TokenPurpose): Promise<string> {
  const token = randomToken();
  const now = new Date();
  await prisma.$transaction([
    prisma.userToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.userToken.create({
      data: {
        tokenHash: sha256(token),
        userId,
        purpose,
        expiresAt: new Date(now.getTime() + TTL_HOURS[purpose] * 3_600_000),
      },
    }),
  ]);
  return token;
}

/** Partners activate in the partner space, Marwen's team in the back office. */
export function passwordLink(token: string, role: Role = "PARTNER"): string {
  const base = role === "PARTNER" ? "/partner/set-password" : "/admin/set-password";
  return absoluteUrl(`${base}?token=${encodeURIComponent(token)}`);
}

export function tokenTtlHours(purpose: TokenPurpose): number {
  return TTL_HOURS[purpose];
}

/** Look up a token without consuming it (to render the form). */
export async function peekUserToken(token: string) {
  if (!token) return null;
  const row = await prisma.userToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, status: true } } },
  });
  if (!row || row.usedAt || row.expiresAt <= new Date() || row.user.status !== "ACTIVE") return null;
  return row;
}
