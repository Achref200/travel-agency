import { formatMoney } from "@/server/money";
import { visibleWallets, type Balance, type Wallets } from "@/server/wallets";

/**
 * The balance, written as the sum it is: balance − held = available.
 * Drawn as a ticket stub (perforated edge) because that is the object this
 * business trades in, and because spelling out the subtraction is what makes
 * "why can't I book?" self-explanatory for both the partner and Marwen.
 * Laid out with a container query so it works full-width or in a side rail.
 */
export function BalanceTicket({ balance, partnerLabel }: { balance: Balance; partnerLabel?: string }) {
  const m = (c: number) => formatMoney(c, balance.currency);
  return (
    <section aria-label={`${balance.currency} balance`} className="@container relative overflow-hidden rounded-md bg-sea text-white">
      <div className="grid grid-cols-2 gap-px @2xl:grid-cols-[1fr_auto_1fr_auto_1.15fr]">
        <Figure label={`${balance.currency} balance`} value={m(balance.balanceCents)} note={`${m(balance.depositedCents)} deposited in total`} />
        <Operator symbol="−" />
        <Figure label="Held for pending requests" value={m(balance.heldCents)} note="Released if a request is not confirmed" />
        <Operator symbol="=" />
        <div className="relative col-span-2 border-t border-dashed border-canvas/25 px-5 py-5 @md:px-6 @md:py-6 @2xl:col-span-1 @2xl:border-l @2xl:border-t-0">
          {/* perforation notches */}
          <span aria-hidden className="absolute -top-2.5 left-[-10px] hidden size-5 rounded-full bg-canvas @2xl:block" />
          <span aria-hidden className="absolute -bottom-2.5 left-[-10px] hidden size-5 rounded-full bg-canvas @2xl:block" />
          <p className="text-sm text-gold-soft">Available to book in {balance.currency}</p>
          <p className={`mt-1 text-3xl font-semibold tabular-nums tracking-tight ${balance.availableCents <= 0 ? "text-gold" : ""}`}>
            {m(balance.availableCents)}
          </p>
          <p className="mt-2 text-xs text-white/60">{partnerLabel ?? `${m(balance.spentCents)} spent on confirmed reservations`}</p>
        </div>
      </div>
    </section>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 px-5 py-5 @md:px-6 @md:py-6">
      <p className="text-xs text-white/70 @md:text-sm">{label}</p>
      <p className="mt-1 text-lg font-medium tabular-nums tracking-tight @md:text-2xl">{value}</p>
      <p className="mt-2 hidden text-xs text-white/50 @md:block">{note}</p>
    </div>
  );
}

function Operator({ symbol }: { symbol: string }) {
  return (
    <div aria-hidden className="hidden items-center px-1 text-2xl font-light text-white/40 @2xl:flex">
      {symbol}
    </div>
  );
}

/**
 * One ticket per wallet. Balances in different currencies are never added
 * together: a TND reservation can only be paid from the TND wallet.
 */
export function WalletTickets({ wallets, partnerLabel }: { wallets: Wallets; partnerLabel?: string }) {
  return (
    <div className="space-y-4">
      {visibleWallets(wallets).map((w) => (
        <BalanceTicket key={w.currency} balance={w} partnerLabel={partnerLabel} />
      ))}
    </div>
  );
}
