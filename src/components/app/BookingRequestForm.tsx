"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { ActionForm, Field, SubmitButton, type ActionResult } from "./forms";
import { StayPicker } from "./StayPicker";

type RoomOption = { value: string; label: string; capacity: number; rate: string; available: boolean };

export type QuotePreview = { ok: true; total: string; nights: number | null; unit: string } | { ok: false; error: string };

/**
 * Partner reservation form. The price shown is computed by the same server
 * code that will price the real request — the browser never sends a price.
 */
export function BookingRequestForm({
  productType,
  productSlug,
  productName,
  rooms,
  priceNote,
  bounds,
  available,
  action,
  preview,
}: {
  productType: "HOTEL" | "TOUR";
  productSlug: string;
  productName: string;
  rooms?: RoomOption[];
  priceNote?: string;
  bounds: { first: string; last: string; blocked: string[] };
  available: string;
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>;
  preview: (form: FormData) => Promise<QuotePreview>;
}) {
  const hotel = productType === "HOTEL";
  const formRef = useRef<HTMLDivElement>(null);
  const [dates, setDates] = useState({ start: "", end: "" });
  const [quote, setQuote] = useState<QuotePreview | null>(null);
  const [pending, startTransition] = useTransition();
  const [revision, setRevision] = useState(0);
  // Default to the smallest available room that fits the default 2 adults,
  // so the form never opens in a state the server would refuse.
  const DEFAULT_ADULTS = 2;
  const firstRoom =
    rooms?.find((r) => r.available && r.capacity >= DEFAULT_ADULTS)?.value ?? rooms?.find((r) => r.available)?.value ?? "couple";

  const ready = Boolean(hotel ? dates.start && dates.end : dates.start);
  // A price only means something for the current dates; with none chosen, show none.
  const shown = ready ? quote : null;

  // Re-quote (debounced) whenever an input that affects the price changes.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const form = formRef.current?.closest("form");
      if (!form) return;
      startTransition(async () => setQuote(await preview(new FormData(form))));
    }, 300);
    return () => clearTimeout(timer);
  }, [dates, revision, ready, preview]);

  const bump = () => setRevision((r) => r + 1);

  return (
    // Requesting is only possible once the server has priced this exact selection.
    <ActionForm action={action} ready={Boolean(shown?.ok)} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div ref={formRef} className="min-w-0 space-y-10" onChange={bump}>
        <input type="hidden" name="productType" value={productType} />
        <input type="hidden" name="productSlug" value={productSlug} />
        <input type="hidden" name="startDate" value={dates.start} />
        <input type="hidden" name="endDate" value={dates.end} />

        <section>
          <h2 className="text-[1.375rem] font-semibold text-ink">{hotel ? "Choose the stay" : "Choose the date"}</h2>
          <p className="mt-1 text-sm text-muted">
            {hotel ? "Select check-in, then check-out." : "Select the day of the experience."} Crossed-out days are not open for booking.
          </p>
          <div className="mt-5 rounded-md border border-line p-5">
            <StayPicker mode={hotel ? "range" : "single"} bounds={bounds} value={dates} onChange={setDates} />
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="text-[1.375rem] font-semibold text-ink">{hotel ? "Room and guests" : "Guests"}</h2>
          {hotel && rooms && (
            <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
              <Field label="Room type" name="roomType">
                <select name="roomType" defaultValue={firstRoom} className="input">
                  {rooms.map((r) => (
                    <option key={r.value} value={r.value} disabled={!r.available}>
                      {r.label} · up to {r.capacity} {r.capacity > 1 ? "guests" : "guest"} · {r.available ? `${r.rate} / night` : "on request"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Rooms" name="rooms">
                <input name="rooms" type="number" min={1} max={10} defaultValue={1} required className="input" />
              </Field>
            </div>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Adults" name="adults">
              <input name="adults" type="number" min={1} max={40} defaultValue={DEFAULT_ADULTS} required className="input" />
            </Field>
            <Field label="Children" name="children" hint="Under 12 years old.">
              <input name="children" type="number" min={0} max={20} defaultValue={0} className="input" />
            </Field>
          </div>
        </section>

        <section className="space-y-5">
          <div>
            <h2 className="text-[1.375rem] font-semibold text-ink">Your client</h2>
            <p className="mt-1 text-sm text-muted">The voucher is issued in this name. Write it exactly as in the passport.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Lead guest full name" name="leadGuestName">
              <input name="leadGuestName" required minLength={2} maxLength={120} autoComplete="off" className="input" />
            </Field>
            <Field label="Guest phone" name="leadGuestPhone" hint="Optional. Used only if the hotel needs to reach the guest.">
              <input name="leadGuestPhone" type="tel" maxLength={40} className="input" />
            </Field>
          </div>
          <Field label="Other guests" name="guestNames" hint="Optional. One name per line.">
            <textarea name="guestNames" rows={3} maxLength={1000} className="input" />
          </Field>
          <Field label="Notes for Marwen Travel" name="notes" hint="Arrival time, special requests…">
            <textarea name="notes" rows={3} maxLength={1000} className="input" />
          </Field>
        </section>
      </div>

      <aside className="lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-md border border-line bg-surface p-6 shadow-card">
          <p className="text-sm text-muted">{productName}</p>
          <div className="mt-2 min-h-[4.5rem]" aria-live="polite">
            {pending && !shown ? (
              <Loader2 className="size-5 animate-spin text-muted" aria-label="Calculating price" />
            ) : shown?.ok ? (
              <>
                <p className="text-[1.75rem] font-bold tabular-nums text-ink">{shown.total}</p>
                <p className="text-sm text-muted">
                  {shown.nights ? `${shown.nights} night${shown.nights > 1 ? "s" : ""} × ${shown.unit}` : priceNote}
                </p>
              </>
            ) : shown && !shown.ok ? (
              <p className="text-sm text-danger" role="alert">{shown.error}</p>
            ) : (
              <p className="text-sm text-muted">{hotel ? "Add dates to see the total." : "Pick a date to see the total."}</p>
            )}
          </div>

          <dl className="mt-5 space-y-2 border-t border-line-soft pt-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Available balance</dt>
              <dd className="font-semibold tabular-nums text-ink">{available}</dd>
            </div>
          </dl>

          <SubmitButton variant="primaryLg" className="mt-6 w-full" pendingLabel="Sending request">
            Request reservation
          </SubmitButton>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            The amount is held on your balance and charged only when Marwen Travel confirms. You receive the voucher by email.
          </p>
        </div>
      </aside>
    </ActionForm>
  );
}
