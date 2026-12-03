import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { DomainError } from "@/server/db";
import { getBalances } from "@/server/ledger";
import { CURRENCIES } from "@/server/money";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { revokeAllSessions } from "@/server/auth/session";
import { sendActivationEmail } from "./applications";

export type PartnerListOptions = {
  q?: string;
  /** active = signed in at least once; invited = never set a password; suspended. */
  status?: "active" | "invited" | "suspended";
  /** Judged on the best-funded wallet: low = under 200 available; empty = nothing available; funded = 200 or more. */
  balance?: "low" | "empty" | "funded";
  sort?: "name" | "balance" | "available" | "last_seen" | "newest";
};

export const LOW_BALANCE_CENTS = 20_000;

export async function listPartners(actor: Actor, options: PartnerListOptions = {}) {
  assertCan(actor, "partners.read");
  const term = options.q?.trim();
  const partners = await prisma.partner.findMany({
    where: term
      ? {
          OR: [
            { companyName: { contains: term } },
            { contactName: { contains: term } },
            { code: { contains: term.toUpperCase() } },
            { city: { contains: term } },
            { user: { email: { contains: term } } },
          ],
        }
      : {},
    include: {
      user: { select: { email: true, status: true, lastLoginAt: true, passwordHash: true } },
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const balances = await getBalances(partners.map((p) => p.id));
  const rows = partners.map(({ user: { passwordHash, ...user }, ...p }) => {
    const state: "active" | "invited" | "suspended" = user.status === "SUSPENDED" ? "suspended" : passwordHash ? "active" : "invited";
    return { ...p, user: { ...user, activated: Boolean(passwordHash) }, state, wallets: balances.get(p.id)! };
  });

  // Balances are computed, not stored, so these filters and sorts run on the (small) partner list in memory.
  // Wallets never mix currencies: filters and sorts look at the partner's best-funded wallet.
  const best = (r: (typeof rows)[number], key: "availableCents" | "balanceCents") => Math.max(...CURRENCIES.map((c) => r.wallets[c][key]));
  const filtered = rows.filter((r) => {
    if (options.status && r.state !== options.status) return false;
    const available = best(r, "availableCents");
    if (options.balance === "empty" && available > 0) return false;
    if (options.balance === "low" && !(available > 0 && available < LOW_BALANCE_CENTS)) return false;
    if (options.balance === "funded" && available < LOW_BALANCE_CENTS) return false;
    return true;
  });
  const sorters: Record<NonNullable<PartnerListOptions["sort"]>, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
    name: (a, b) => a.companyName.localeCompare(b.companyName),
    balance: (a, b) => best(b, "balanceCents") - best(a, "balanceCents"),
    available: (a, b) => best(b, "availableCents") - best(a, "availableCents"),
    last_seen: (a, b) => (b.user.lastLoginAt?.getTime() ?? 0) - (a.user.lastLoginAt?.getTime() ?? 0),
    newest: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  };
  return filtered.sort(sorters[options.sort ?? "newest"]);
}

export async function getPartnerForAdmin(actor: Actor, partnerId: string) {
  assertCan(actor, "partners.read");
  const partner = await prisma.partner.findUnique({
    where: { id: partnerId },
    include: {
      user: { select: { id: true, email: true, status: true, lastLoginAt: true, createdAt: true, passwordHash: true } },
      application: { select: { id: true, createdAt: true, monthlyVolume: true, message: true } },
    },
  });
  if (!partner) return null;
  const { passwordHash, ...user } = partner.user;
  return { ...partner, user: { ...user, activated: Boolean(passwordHash) } };
}

export async function listApplications(actor: Actor, status?: "EMAIL_UNVERIFIED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED") {
  assertCan(actor, "partners.read");
  return prisma.partnerApplication.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function getApplication(actor: Actor, id: string) {
  assertCan(actor, "partners.read");
  return prisma.partnerApplication.findUnique({ where: { id }, include: { partner: { select: { id: true, code: true } } } });
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

/** Fields a partner may edit themselves. Company identity changes go through Marwen. */
export const partnerProfileSchema = z.object({
  contactName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,40}$/, "Enter an international phone number"),
  address: optional(191),
  website: z.union([z.literal(""), z.string().trim().url().max(191)]).optional().transform((v) => v || null),
});

export async function updateOwnProfile(actor: Actor, input: z.input<typeof partnerProfileSchema>) {
  assertCan(actor, "profile.own");
  if (!actor.partnerId) throw new DomainError("not_partner", "Not a partner account.");
  const data = partnerProfileSchema.parse(input);
  await prisma.$transaction([
    prisma.partner.update({ where: { id: actor.partnerId }, data }),
    prisma.user.update({ where: { id: actor.userId }, data: { name: data.contactName } }),
  ]);
  await audit({ actor, action: "partner.profile_updated", entity: "Partner", entityId: actor.partnerId, data: { fields: Object.keys(data) } });
}

export const adminPartnerSchema = partnerProfileSchema.extend({
  companyName: z.string().trim().min(2).max(160),
  country: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  registrationNumber: optional(80),
  internalNotes: optional(5000),
});

export async function adminUpdatePartner(actor: Actor, partnerId: string, input: z.input<typeof adminPartnerSchema>) {
  assertCan(actor, "partners.manage");
  const data = adminPartnerSchema.parse(input);
  const partner = await prisma.partner.update({ where: { id: partnerId }, data });
  await prisma.user.update({ where: { id: partner.userId }, data: { name: data.contactName } });
  await audit({ actor, action: "partner.updated", entity: "Partner", entityId: partnerId, data: { fields: Object.keys(data) } });
}

/** Suspension blocks sign-in immediately and kills every open session. */
export async function setPartnerSuspended(actor: Actor, partnerId: string, suspended: boolean) {
  assertCan(actor, "partners.manage");
  const partner = await prisma.partner.findUniqueOrThrow({ where: { id: partnerId } });
  await prisma.user.update({ where: { id: partner.userId }, data: { status: suspended ? "SUSPENDED" : "ACTIVE" } });
  if (suspended) await revokeAllSessions(partner.userId);
  await audit({ actor, action: suspended ? "partner.suspended" : "partner.reactivated", entity: "Partner", entityId: partnerId });
}

export async function resendActivation(actor: Actor, partnerId: string): Promise<boolean> {
  assertCan(actor, "partners.manage");
  const partner = await prisma.partner.findUniqueOrThrow({ where: { id: partnerId }, include: { user: true } });
  if (partner.user.passwordHash) throw new DomainError("already_active", "This partner already set a password. They can use “Forgot password”.");
  const sent = await sendActivationEmail(partner.user.id, partner.user.email, partner.user.name);
  await audit({ actor, action: "partner.activation_resent", entity: "Partner", entityId: partnerId, data: { sent } });
  return sent;
}

export async function listOwnSessions(actor: Actor) {
  return prisma.session.findMany({
    where: { userId: actor.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true, ip: true, userAgent: true },
  });
}

export async function revokeOwnSession(actor: Actor, sessionId: string) {
  await prisma.session.updateMany({ where: { id: sessionId, userId: actor.userId, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit({ actor, action: "auth.session_revoked", entity: "Session", entityId: sessionId });
}
