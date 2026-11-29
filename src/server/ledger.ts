import "server-only";
import type { LedgerType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { DomainError, lockPartner, TX_OPTIONS, type Tx } from "@/server/db";
import { DEFAULT_CURRENCY } from "@/server/money";
import { sendEmail } from "@/server/email/send";
import { ledgerEntryEmail } from "@/server/email/templates";
import { notifyUser } from "@/server/notifications";
import { formatMoney } from "@/server/money";
import { assertCan, type Actor } from "@/server/auth/permissions";

type Db = Tx | typeof prisma;

export const LEDGER_LABELS: Record<LedgerType, string> = {
  DEPOSIT: "Deposit",
  BOOKING_CHARGE: "Reservation charge",
  REFUND: "Refund",
  ADJUSTMENT: "Adjustment",
  WITHDRAWAL: "Withdrawal",
};

export type Balance = {
  /** Sum of every ledger entry. */
  balanceCents: number;
  /** Quoted amount of reservations waiting for a decision. */
  heldCents: number;
  /** What the partner can still commit: balance − held. */
  availableCents: number;
  depositedCents: number;
  spentCents: number;
  currency: string;
};

export async function getBalance(partnerId: string, db: Db = prisma): Promise<Balance> {
  const [byType, held] = await Promise.all([
    db.ledgerEntry.groupBy({ by: ["type"], where: { partnerId }, _sum: { amountCents: true } }),
    db.partnerBooking.aggregate({ where: { partnerId, status: "PENDING" }, _sum: { quotedCents: true } }),
  ]);
  const sum = (type: LedgerType) => byType.find((r) => r.type === type)?._sum.amountCents ?? 0;
  const balanceCents = byType.reduce((acc, r) => acc + (r._sum.amountCents ?? 0), 0);
  const heldCents = held._sum.quotedCents ?? 0;
  return {
    balanceCents,
    heldCents,
    availableCents: balanceCents - heldCents,
    depositedCents: sum("DEPOSIT"),
    spentCents: -(sum("BOOKING_CHARGE") + sum("REFUND")),
    currency: DEFAULT_CURRENCY,
  };
}

/** Balances for many partners in two queries (admin list). */
export async function getBalances(partnerIds: string[]): Promise<Map<string, Balance>> {
  const [entries, holds] = await Promise.all([
    prisma.ledgerEntry.groupBy({ by: ["partnerId", "type"], where: { partnerId: { in: partnerIds } }, _sum: { amountCents: true } }),
    prisma.partnerBooking.groupBy({ by: ["partnerId"], where: { partnerId: { in: partnerIds }, status: "PENDING" }, _sum: { quotedCents: true } }),
  ]);
  const map = new Map<string, Balance>();
  for (const id of partnerIds) {
    const rows = entries.filter((e) => e.partnerId === id);
    const sum = (type: LedgerType) => rows.find((r) => r.type === type)?._sum.amountCents ?? 0;
    const balanceCents = rows.reduce((acc, r) => acc + (r._sum.amountCents ?? 0), 0);
    const heldCents = holds.find((h) => h.partnerId === id)?._sum.quotedCents ?? 0;
    map.set(id, {
      balanceCents,
      heldCents,
      availableCents: balanceCents - heldCents,
      depositedCents: sum("DEPOSIT"),
      spentCents: -(sum("BOOKING_CHARGE") + sum("REFUND")),
      currency: DEFAULT_CURRENCY,
    });
  }
  return map;
}

export const manualEntrySchema = z
  .object({
    type: z.enum(["DEPOSIT", "ADJUSTMENT", "WITHDRAWAL"]),
    /** Always positive in the form; `direction` gives the sign for adjustments. */
    amountCents: z.number().int().positive().max(100_000_000),
    direction: z.enum(["credit", "debit"]).default("credit"),
    description: z.string().trim().min(3).max(255),
    externalRef: z.string().trim().max(100).optional(),
  })
  .transform((v) => ({
    ...v,
    signedCents:
      v.type === "DEPOSIT" ? v.amountCents : v.type === "WITHDRAWAL" ? -v.amountCents : v.direction === "debit" ? -v.amountCents : v.amountCents,
  }));

export type ManualEntryInput = z.input<typeof manualEntrySchema>;

/**
 * Record money received from or returned to a partner, or a correction.
 * A debit may never take the available balance below zero — the partner
 * would otherwise hold reservations Marwen has no money for.
 */
export async function recordManualEntry(actor: Actor, partnerId: string, input: ManualEntryInput) {
  assertCan(actor, "ledger.write");
  const entry = manualEntrySchema.parse(input);

  const created = await prisma.$transaction(async (tx) => {
    await lockPartner(tx, partnerId);
    if (entry.signedCents < 0) {
      const { availableCents } = await getBalance(partnerId, tx);
      if (availableCents + entry.signedCents < 0) {
        throw new DomainError(
          "insufficient_balance",
          `Only ${formatMoney(availableCents)} is available (pending reservations are held).`,
        );
      }
    }
    const row = await tx.ledgerEntry.create({
      data: {
        partnerId,
        type: entry.type,
        amountCents: entry.signedCents,
        currency: DEFAULT_CURRENCY,
        description: entry.description,
        externalRef: entry.externalRef || null,
        createdById: actor.userId,
      },
    });
    await audit({ actor, action: `ledger.${entry.type.toLowerCase()}`, entity: "LedgerEntry", entityId: row.id, data: { partnerId, amountCents: row.amountCents } }, tx);
    return row;
  }, TX_OPTIONS);

  await announceEntry(partnerId, created);
  return created;
}

/**
 * Cancel a manual entry by posting its exact opposite. Reservation charges
 * are reversed by cancelling the reservation instead, which also revokes the
 * voucher — reversing the money alone would leave a usable voucher behind.
 */
export async function reverseEntry(actor: Actor, entryId: string, reason: string) {
  assertCan(actor, "ledger.write");
  const why = reason.trim();
  if (why.length < 3) throw new DomainError("reason_required", "Explain why the entry is reversed.");

  const reversal = await prisma.$transaction(async (tx) => {
    const original = await tx.ledgerEntry.findUnique({ where: { id: entryId }, include: { reversal: true } });
    if (!original) throw new DomainError("not_found", "Entry not found.");
    if (original.type === "BOOKING_CHARGE" || original.type === "REFUND") {
      throw new DomainError("use_cancellation", "Cancel the reservation instead of reversing its charge.");
    }
    if (original.reversal || original.reversesId) throw new DomainError("already_reversed", "This entry is already part of a reversal.");

    await lockPartner(tx, original.partnerId);
    if (original.amountCents > 0) {
      const { availableCents } = await getBalance(original.partnerId, tx);
      if (availableCents - original.amountCents < 0) {
        throw new DomainError("insufficient_balance", "Reversing this would make the available balance negative.");
      }
    }
    const row = await tx.ledgerEntry.create({
      data: {
        partnerId: original.partnerId,
        type: "ADJUSTMENT",
        amountCents: -original.amountCents,
        currency: original.currency,
        description: `Reversal of ${LEDGER_LABELS[original.type].toLowerCase()}: ${why}`.slice(0, 255),
        externalRef: original.externalRef,
        reversesId: original.id,
        createdById: actor.userId,
      },
    });
    await audit({ actor, action: "ledger.reversed", entity: "LedgerEntry", entityId: original.id, data: { reversalId: row.id, reason: why } }, tx);
    return row;
  }, TX_OPTIONS);

  await announceEntry(reversal.partnerId, reversal);
  return reversal;
}

async function announceEntry(partnerId: string, entry: { type: LedgerType; amountCents: number; currency: string; description: string; externalRef: string | null }) {
  const partner = await prisma.partner.findUniqueOrThrow({ where: { id: partnerId }, include: { user: true } });
  const { balanceCents } = await getBalance(partnerId);
  const label = LEDGER_LABELS[entry.type];
  await notifyUser(partner.userId, {
    kind: "ledger.entry",
    title: `${label}: ${formatMoney(entry.amountCents, entry.currency)}`,
    body: entry.description,
    href: "/partner/statement",
  }, prisma, { email: false }); // the statement email below carries it
  await sendEmail(ledgerEntryEmail(partner.user.email, { ...entry, typeLabel: label }, balanceCents));
}

export type StatementRow = {
  id: string;
  createdAt: Date;
  type: LedgerType;
  description: string;
  externalRef: string | null;
  amountCents: number;
  runningCents: number;
  bookingReference: string | null;
  reversed: boolean;
  reversesId: string | null;
};

export type StatementFilter = { from?: Date; to?: Date; type?: LedgerType };

/**
 * Full statement with a running balance. The running total is computed over
 * every entry first, then filtered, so a filtered view still shows true
 * balances. Partner ledgers are small (hundreds of rows), so this is cheap.
 */
export async function getStatement(partnerId: string, filter: StatementFilter = {}): Promise<StatementRow[]> {
  const entries = await prisma.ledgerEntry.findMany({
    where: { partnerId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { booking: { select: { reference: true } }, reversal: { select: { id: true } } },
  });
  let running = 0;
  const rows = entries.map((e) => {
    running += e.amountCents;
    return {
      id: e.id,
      createdAt: e.createdAt,
      type: e.type,
      description: e.description,
      externalRef: e.externalRef,
      amountCents: e.amountCents,
      runningCents: running,
      bookingReference: e.booking?.reference ?? null,
      reversed: Boolean(e.reversal),
      reversesId: e.reversesId,
    };
  });
  return rows
    .filter((r) => (!filter.from || r.createdAt >= filter.from) && (!filter.to || r.createdAt <= filter.to) && (!filter.type || r.type === filter.type))
    .reverse();
}

/** Monthly spend (charges net of refunds) for the last `months` months. */
export async function monthlySpend(partnerId: string, months = 6): Promise<{ month: string; cents: number }[]> {
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCMonth(since.getUTCMonth() - (months - 1));
  const entries = await prisma.ledgerEntry.findMany({
    where: { partnerId, type: { in: ["BOOKING_CHARGE", "REFUND"] }, createdAt: { gte: since } },
    select: { amountCents: true, createdAt: true },
  });
  const buckets: { month: string; cents: number }[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(since);
    d.setUTCMonth(since.getUTCMonth() + i);
    buckets.push({ month: d.toISOString().slice(0, 7), cents: 0 });
  }
  for (const e of entries) {
    const bucket = buckets.find((b) => b.month === e.createdAt.toISOString().slice(0, 7));
    if (bucket) bucket.cents -= e.amountCents;
  }
  return buckets;
}

export function statementCsv(rows: StatementRow[], currency = DEFAULT_CURRENCY): string {
  const quote = (s: string) => (/[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const cell = (v: unknown) => {
    // Amounts are numbers we format ourselves; only free text can carry a formula.
    if (typeof v === "number") return v.toFixed(2);
    const s = String(v ?? "");
    // Neutralise spreadsheet formula injection (=, +, -, @ at cell start).
    return quote(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
  };
  const header = ["Date", "Type", "Description", "Reference", "Reservation", `Amount (${currency})`, `Balance (${currency})`];
  const lines = [...rows].reverse().map((r) =>
    [
      r.createdAt.toISOString().replace("T", " ").slice(0, 16),
      LEDGER_LABELS[r.type],
      r.description,
      r.externalRef,
      r.bookingReference,
      r.amountCents / 100,
      r.runningCents / 100,
    ]
      .map(cell)
      .join(","),
  );
  return `﻿${[header.join(","), ...lines].join("\r\n")}\r\n`;
}
