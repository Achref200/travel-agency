import type { LedgerType } from "@prisma/client";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney, type Currency } from "@/server/money";

/**
 * Pure wallet arithmetic, shared by the ledger (server) and the balance
 * tickets (UI), and unit-tested without a database.
 */

export type Balance = {
  /** Sum of every ledger entry in this currency. */
  balanceCents: number;
  /** Quoted amount of reservations in this currency waiting for a decision. */
  heldCents: number;
  /** What the partner can still commit in this currency: balance − held. */
  availableCents: number;
  depositedCents: number;
  spentCents: number;
  currency: Currency;
  /** True once any ledger entry or pending hold exists in this currency. */
  used: boolean;
};

/** One prepaid balance per currency. Wallets never mix: nothing is converted. */
export type Wallets = Record<Currency, Balance>;

export type TypeTotal = { type: LedgerType; cents: number; count: number };

/** Pure: fold per-type ledger totals and pending holds into one wallet. */
export function buildBalance(currency: Currency, totals: TypeTotal[], heldCents: number, heldCount = 0): Balance {
  const sum = (type: LedgerType) => totals.filter((r) => r.type === type).reduce((acc, r) => acc + r.cents, 0);
  const balanceCents = totals.reduce((acc, r) => acc + r.cents, 0);
  return {
    balanceCents,
    heldCents,
    availableCents: balanceCents - heldCents,
    depositedCents: sum("DEPOSIT"),
    // Written as a subtraction so an unused wallet shows 0, not -0.
    spentCents: 0 - (sum("BOOKING_CHARGE") + sum("REFUND")),
    currency,
    used: heldCount > 0 || totals.some((r) => r.count > 0),
  };
}

/** Wallets worth showing: the default currency always, others while they hold or reserve money. */
export function visibleWallets(wallets: Wallets): Balance[] {
  return CURRENCIES.map((c) => wallets[c]).filter((w) => w.currency === DEFAULT_CURRENCY || w.balanceCents !== 0 || w.availableCents !== w.balanceCents);
}


/** Formatted available amount per wallet, for forms that pick the wallet by product. */
export function availableByCurrency(wallets: Wallets): Record<Currency, string> {
  return Object.fromEntries(CURRENCIES.map((c) => [c, formatMoney(wallets[c].availableCents, c)])) as Record<Currency, string>;
}
