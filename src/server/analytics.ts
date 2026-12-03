import "server-only";
import { prisma } from "@/lib/prisma";
import { addDays, businessToday } from "@/server/availability";
import { emailProviderConfigured } from "@/server/email/send";
import { assertCan, type Actor } from "@/server/auth/permissions";
import type { Currency } from "@/server/money";

/**
 * Back-office analytics. Every money figure comes from the ledger (the same
 * source as the statements), so the dashboard and a partner's statement can
 * never disagree.
 */

export const PERIODS = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 } as const;
export type PeriodKey = keyof typeof PERIODS;

export type Kpis = {
  requested: number;
  confirmed: number;
  declined: number;
  confirmedCents: number;
  refundedCents: number;
  depositsCents: number;
  approvalRate: number | null;
  avgDecisionHours: number | null;
  activePartners: number;
  newPartners: number;
};

/** Money figures are for one currency: USD and EUR are never added together. */
export async function kpis(actor: Actor, days: number, currency: Currency): Promise<{ current: Kpis; previous: Kpis }> {
  assertCan(actor, "partners.read");
  const now = new Date();
  const from = new Date(now.getTime() - days * 86_400_000);
  const before = new Date(from.getTime() - days * 86_400_000);
  const [current, previous] = await Promise.all([window(from, now, currency), window(before, from, currency)]);
  return { current, previous };
}

async function window(from: Date, to: Date, currency: Currency): Promise<Kpis> {
  const range = { gte: from, lt: to };
  const [requested, decided, ledger, activePartners, newPartners] = await Promise.all([
    prisma.partnerBooking.count({ where: { createdAt: range } }),
    prisma.partnerBooking.findMany({
      where: { decidedAt: range, status: { in: ["APPROVED", "REJECTED", "CANCELLED"] } },
      select: { status: true, createdAt: true, decidedAt: true, finalCents: true },
    }),
    prisma.ledgerEntry.groupBy({ by: ["type"], where: { createdAt: range, currency }, _sum: { amountCents: true } }),
    prisma.partnerBooking.findMany({ where: { createdAt: range }, distinct: ["partnerId"], select: { partnerId: true } }),
    prisma.partner.count({ where: { createdAt: range } }),
  ]);
  const sum = (type: string) => ledger.find((l) => l.type === type)?._sum.amountCents ?? 0;
  const confirmed = decided.filter((d) => d.status !== "REJECTED").length;
  const declined = decided.filter((d) => d.status === "REJECTED").length;
  const hours = decided.filter((d) => d.decidedAt).map((d) => (d.decidedAt!.getTime() - d.createdAt.getTime()) / 3_600_000);
  return {
    requested,
    confirmed,
    declined,
    confirmedCents: -sum("BOOKING_CHARGE"),
    refundedCents: sum("REFUND"),
    depositsCents: sum("DEPOSIT"),
    approvalRate: confirmed + declined ? confirmed / (confirmed + declined) : null,
    avgDecisionHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null,
    activePartners: activePartners.length,
    newPartners,
  };
}

/** Net confirmed revenue (charges − refunds) per week, oldest first. */
export async function weeklyRevenue(actor: Actor, currency: Currency, weeks = 12): Promise<{ week: string; cents: number }[]> {
  assertCan(actor, "partners.read");
  const today = new Date();
  const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const start = new Date(monday.getTime() - (weeks - 1) * 7 * 86_400_000);
  const rows = await prisma.ledgerEntry.findMany({
    where: { currency, type: { in: ["BOOKING_CHARGE", "REFUND"] }, createdAt: { gte: start } },
    select: { amountCents: true, createdAt: true },
  });
  const buckets = Array.from({ length: weeks }, (_, i) => ({ start: new Date(start.getTime() + i * 7 * 86_400_000), cents: 0 }));
  for (const r of rows) {
    const i = Math.floor((r.createdAt.getTime() - start.getTime()) / (7 * 86_400_000));
    if (buckets[i]) buckets[i].cents -= r.amountCents;
  }
  return buckets.map((b) => ({ week: b.start.toISOString().slice(0, 10), cents: b.cents }));
}

export async function topPartners(actor: Actor, days: number, currency: Currency, take = 5) {
  assertCan(actor, "partners.read");
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.ledgerEntry.groupBy({
    by: ["partnerId"],
    where: { currency, type: { in: ["BOOKING_CHARGE", "REFUND"] }, createdAt: { gte: since } },
    _sum: { amountCents: true },
    orderBy: { _sum: { amountCents: "asc" } },
    take,
  });
  const partners = await prisma.partner.findMany({ where: { id: { in: rows.map((r) => r.partnerId) } }, select: { id: true, companyName: true, code: true } });
  return rows
    .map((r) => ({ ...partners.find((p) => p.id === r.partnerId)!, cents: -(r._sum.amountCents ?? 0) }))
    .filter((r) => r.cents > 0);
}

export async function topProducts(actor: Actor, days: number, currency: Currency, take = 5) {
  assertCan(actor, "partners.read");
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.partnerBooking.groupBy({
    by: ["productName", "productType"],
    where: { currency, status: "APPROVED", decidedAt: { gte: since } },
    _count: { _all: true },
    _sum: { finalCents: true },
    orderBy: { _sum: { finalCents: "desc" } },
    take,
  });
  return rows.map((r) => ({ name: r.productName.trim(), type: r.productType, count: r._count._all, cents: r._sum.finalCents ?? 0 }));
}

export async function recentActivity(actor: Actor, take = 12) {
  assertCan(actor, "partners.read");
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take });
  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.actorId).filter((x): x is string => Boolean(x)) } },
    select: { id: true, name: true },
  });
  return rows.map((r) => ({ ...r, actorName: users.find((u) => u.id === r.actorId)?.name ?? null }));
}

export type Diagnostic = { id: string; level: "ok" | "warn" | "error"; title: string; detail: string; href?: string };

/**
 * Health checks a manager can act on: configuration that blocks real use,
 * work that is waiting too long, and partners about to run out of balance.
 */
export async function diagnostics(actor: Actor): Promise<Diagnostic[]> {
  assertCan(actor, "partners.read");
  const dayAgo = new Date(Date.now() - 86_400_000);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const today = businessToday();
  const [stalePending, failedEmails, staleApplications, soonUnconfirmed, balances] = await Promise.all([
    prisma.partnerBooking.count({ where: { status: "PENDING", createdAt: { lt: dayAgo } } }),
    prisma.emailLog.count({ where: { status: "FAILED", createdAt: { gte: weekAgo } } }),
    prisma.partnerApplication.count({ where: { status: "PENDING_REVIEW", emailVerifiedAt: { lt: new Date(Date.now() - 2 * 86_400_000) } } }),
    prisma.partnerBooking.count({ where: { status: "PENDING", startDate: { lte: addDays(today, 3) } } }),
    prisma.ledgerEntry.groupBy({ by: ["partnerId", "currency"], _sum: { amountCents: true } }),
  ]);
  // A partner is low when no wallet (in any currency) holds 200 or more.
  const best = new Map<string, number>();
  for (const b of balances) best.set(b.partnerId, Math.max(best.get(b.partnerId) ?? -Infinity, b._sum.amountCents ?? 0));
  const lowBalance = [...best.values()].filter((cents) => cents < 20_000).length;
  const voucherSecret = (process.env.VOUCHER_SECRET ?? "").length >= 32;

  const out: Diagnostic[] = [
    emailProviderConfigured()
      ? { id: "email", level: "ok", title: "Email delivery", detail: "Provider configured; emails leave the server." }
      : { id: "email", level: "warn", title: "Email is not being sent", detail: "No provider key: emails are only logged. Partners receive nothing.", href: "/admin/mailbox" },
    voucherSecret
      ? { id: "voucher", level: "ok", title: "Voucher signing", detail: "VOUCHER_SECRET is set." }
      : { id: "voucher", level: "error", title: "Voucher signing key missing", detail: "Set VOUCHER_SECRET (32+ characters) before issuing vouchers in production." },
    failedEmails
      ? { id: "failed-mail", level: "error", title: `${failedEmails} email${failedEmails > 1 ? "s" : ""} failed this week`, detail: "Partners may be missing invitations or vouchers.", href: "/admin/mailbox" }
      : { id: "failed-mail", level: "ok", title: "No failed emails", detail: "Nothing bounced in the last 7 days." },
    soonUnconfirmed
      ? { id: "soon", level: "error", title: `${soonUnconfirmed} request${soonUnconfirmed > 1 ? "s" : ""} start within 3 days`, detail: "Still awaiting a decision — the guest may already be travelling.", href: "/admin/reservations?status=PENDING&sort=checkin_asc" }
      : { id: "soon", level: "ok", title: "No urgent requests", detail: "Nothing pending starts in the next 3 days." },
    stalePending
      ? { id: "stale", level: "warn", title: `${stalePending} request${stalePending > 1 ? "s" : ""} waiting over 24 h`, detail: "Partners are waiting for an answer.", href: "/admin/reservations?status=PENDING" }
      : { id: "stale", level: "ok", title: "Requests answered quickly", detail: "None waiting over 24 hours." },
    staleApplications
      ? { id: "apps", level: "warn", title: `${staleApplications} application${staleApplications > 1 ? "s" : ""} older than 2 days`, detail: "The application page promises a reply within two working days.", href: "/admin/partners/applications" }
      : { id: "apps", level: "ok", title: "Applications on time", detail: "All reviewed within two days." },
    lowBalance
      ? { id: "balance", level: "warn", title: `${lowBalance} partner${lowBalance > 1 ? "s" : ""} below 200 in every wallet`, detail: "They cannot book much more until they top up.", href: "/admin/partners?balance=low" }
      : { id: "balance", level: "ok", title: "Balances healthy", detail: "Every partner has at least 200 in one wallet." },
  ];
  return out.sort((a, b) => ["error", "warn", "ok"].indexOf(a.level) - ["error", "warn", "ok"].indexOf(b.level));
}
