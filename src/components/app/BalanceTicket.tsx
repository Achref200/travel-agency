import { formatMoney } from "@/server/money";
import type { Balance } from "@/server/ledger";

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
    <section aria-label="Balance" className="@container relative overflow-hidden rounded-md bg-sea text-canvas">
      <div className="grid gap-px @2xl:grid-cols-[1fr_auto_1fr_auto_1.15fr]">
        <Figure label="Balance" value={m(balance.balanceCents)} note={`${m(balance.depositedCents)} deposited in total`} />
        <Operator symbol="−" />
        <Figure label="Held for pending requests" value={m(balance.heldCents)} note="Released if a request is not confirmed" />
        <Operator symbol="=" />
        <div className="relative border-t border-dashed border-canvas/25 px-6 py-6 @2xl:border-l @2xl:border-t-0">
          {/* perforation notches */}
          <span aria-hidden className="absolute -top-2.5 left-[-10px] hidden size-5 rounded-full bg-canvas @2xl:block" />
          <span aria-hidden className="absolute -bottom-2.5 left-[-10px] hidden size-5 rounded-full bg-canvas @2xl:block" />
          <p className="text-sm text-gold-soft">Available to book</p>
          <p className={`mt-1 text-3xl font-semibold tabular-nums tracking-tight ${balance.availableCents <= 0 ? "text-gold" : ""}`}>
            {m(balance.availableCents)}
          </p>
          <p className="mt-2 text-xs text-canvas/60">{partnerLabel ?? `${m(balance.spentCents)} spent on confirmed reservations`}</p>
        </div>
      </div>
    </section>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="px-6 py-6">
      <p className="text-sm text-canvas/70">{label}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-canvas/50">{note}</p>
    </div>
  );
}

function Operator({ symbol }: { symbol: string }) {
  return (
    <div aria-hidden className="hidden items-center px-1 text-2xl font-light text-canvas/40 @2xl:flex">
      {symbol}
    </div>
  );
}
