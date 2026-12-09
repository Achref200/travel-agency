"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { ActionForm, Field, SubmitButton, type ActionResult } from "./forms";
import { StayPicker } from "./StayPicker";

type RoomOption = { value: string; label: string; capacity: number; rate: string; available: boolean };
type RouteOption = { id: string; label: string; group: string; price: string; currency: string };
type VehicleOption = { slug: string; name: string; className: string; passengers: number; luggage: number };

export type QuotePreview = { ok: true; total: string; nights: number | null; unit: string; note?: string } | { ok: false; error: string };

/**
 * Partner reservation form. The price shown is computed by the same server
 * code that will price the real request — the browser never sends a price.
 */
export function BookingRequestForm({
  productType,
  productSlug,
  productName,
  rooms,
  routes,
  vehicles,
  priceNote,
  bounds,
  currency,
  available,
  action,
  preview,
}: {
  productType: "HOTEL" | "TOUR" | "TRANSFER";
  productSlug: string;
  productName: string;
  rooms?: RoomOption[];
  /** Transfers: the route is chosen in the form. */
  routes?: RouteOption[];
  vehicles?: VehicleOption[];
  priceNote?: string;
  bounds: { first: string; last: string; blocked: string[] };
  /** The product's currency (hotels, excursions). Transfers take it from the chosen route. */
  currency?: string;
  /** Formatted available balance per wallet currency, e.g. { TND: "TND 1,200.00" }. */
  available: Record<string, string>;
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>;
  preview: (form: FormData) => Promise<QuotePreview>;
}) {
  const hotel = productType === "HOTEL";
  const transfer = productType === "TRANSFER";
  const [withReturn, setWithReturn] = useState(false);
  const [routeId, setRouteId] = useState(productSlug);
  const route = routes?.find((r) => r.id === routeId);
  // Only the wallet in the product's currency can pay for it.
  const walletCurrency = route?.currency ?? currency ?? routes?.[0]?.currency ?? Object.keys(available)[0];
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

  const ready = Boolean(hotel ? dates.start && dates.end : dates.start) && (!transfer || Boolean(routeId));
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
  }, [dates, revision, ready, preview, withReturn, routeId]);

  const bump = () => setRevision((r) => r + 1);

  return (
    // Requesting is only possible once the server has priced this exact selection.
    <ActionForm action={action} ready={Boolean(shown?.ok)} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div ref={formRef} className="min-w-0 space-y-10" onChange={bump}>
        <input type="hidden" name="productType" value={productType} />
        {!transfer && <input type="hidden" name="productSlug" value={productSlug} />}
        {transfer && <input type="hidden" name="withReturn" value={withReturn ? "1" : "0"} />}

        {transfer && routes && (
          <section>
            <h2 className="text-[1.375rem] font-semibold text-ink">Route</h2>
            <p className="mt-1 text-sm text-muted">Private transfer, priced per vehicle and per direction.</p>
            <div className="mt-5">
              <Field label="From and to" name="productSlug">
                <select name="productSlug" required value={routeId} onChange={(e) => setRouteId(e.target.value)} className="input">
                  <option value="" disabled>
                    Choose a route
                  </option>
                  {[...new Set(routes.map((r) => r.group))].map((group) => (
                    <optgroup key={group} label={group}>
                      {routes
                        .filter((r) => r.group === group)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label} · {r.price}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>
          </section>
        )}
        <input type="hidden" name="startDate" value={dates.start} />
        <input type="hidden" name="endDate" value={dates.end} />

        <section>
          <h2 className="text-[1.375rem] font-semibold text-ink">{hotel ? "Choose the stay" : transfer ? "Pick-up day" : "Choose the date"}</h2>
          <p className="mt-1 text-sm text-muted">
            {hotel ? "Select check-in, then check-out. Click the same day twice for a same-day stay." : transfer ? "Select the day of the outbound transfer." : "Select the day of the excursion."}{" "}
            Crossed-out days are not open for booking.
          </p>
          <div className="mt-5 rounded-md border border-line p-5">
            <StayPicker mode={hotel ? "range" : "single"} bounds={bounds} value={dates} onChange={setDates} />
          </div>
        </section>

        {transfer && vehicles && (
          <section className="space-y-5">
            <h2 className="text-[1.375rem] font-semibold text-ink">Pick-up details</h2>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Pick-up time" name="pickupTime" hint="Istanbul time.">
                <input name="pickupTime" type="time" required className="input" />
              </Field>
              <Field label="Flight number" name="flightNumber" hint="Optional. We follow the flight.">
                <input name="flightNumber" maxLength={20} placeholder="TK 1234" autoComplete="off" className="input uppercase" />
              </Field>
              <Field label="Bags" name="luggage">
                <input name="luggage" type="number" min={0} max={40} defaultValue={2} required className="input" />
              </Field>
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-ink">Vehicle</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {vehicles.map((v, i) => (
                  <label
                    key={v.slug}
                    className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-4 transition-colors has-[:checked]:border-ink has-[:checked]:bg-soft"
                  >
                    <input type="radio" name="vehicle" value={v.slug} defaultChecked={i === 0} className="mt-1 size-4 accent-brand" />
                    <span>
                      <span className="block text-sm font-semibold text-ink">{v.name}</span>
                      <span className="block text-xs text-muted">
                        {v.className} · up to {v.passengers} passengers · {v.luggage} bags
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="rounded-md border border-line p-4">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-ink">
                <input type="checkbox" checked={withReturn} onChange={(e) => setWithReturn(e.target.checked)} className="size-4 accent-brand" />
                Add the return transfer
              </label>
              {withReturn && (
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Return day" name="returnDate">
                    <input name="returnDate" type="date" required min={dates.start || bounds.first} max={bounds.last} className="input" />
                  </Field>
                  <Field label="Return pick-up time" name="returnTime">
                    <input name="returnTime" type="time" required className="input" />
                  </Field>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="space-y-5">
          <h2 className="text-[1.375rem] font-semibold text-ink">{hotel ? "Room and guests" : transfer ? "Passengers" : "Guests"}</h2>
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
          <p className="text-sm text-muted">{transfer ? (route?.label ?? "Private transfer") : productName}</p>
          <div className="mt-2 min-h-[4.5rem]" aria-live="polite">
            {pending && !shown ? (
              <Loader2 className="size-5 animate-spin text-muted" aria-label="Calculating price" />
            ) : shown?.ok ? (
              <>
                <p className="text-[1.75rem] font-bold tabular-nums text-ink">{shown.total}</p>
                <p className="text-sm text-muted">
                  {shown.nights
                    ? `${shown.nights} night${shown.nights > 1 ? "s" : ""} × ${shown.unit}`
                    : (shown.note ?? priceNote)}
                </p>
              </>
            ) : shown && !shown.ok ? (
              <p className="text-sm text-danger" role="alert">{shown.error}</p>
            ) : (
              <p className="text-sm text-muted">
                {hotel ? "Add dates to see the total." : transfer ? "Choose the route and day to see the total." : "Pick a date to see the total."}
              </p>
            )}
          </div>

          <dl className="mt-5 space-y-2 border-t border-line-soft pt-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Available {walletCurrency} balance</dt>
              <dd className="font-semibold tabular-nums text-ink">{available[walletCurrency] ?? "—"}</dd>
            </div>
          </dl>

          <SubmitButton variant="primaryLg" className="mt-6 w-full" pendingLabel="Sending request">
            Request reservation
          </SubmitButton>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            The amount is held on your balance and charged only when Marwen Travel confirms. You receive the voucher by email.
            {transfer && " The driver meets your client with a name sign and follows the flight for delays."}
          </p>
        </div>
      </aside>
    </ActionForm>
  );
}
