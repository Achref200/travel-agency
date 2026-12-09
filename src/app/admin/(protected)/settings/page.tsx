import type { Metadata } from "next";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { Badge, EmptyState, PageHeader, Panel } from "@/components/app/ui";
import { addDays, businessToday, formatDateOnly } from "@/server/availability";
import { requireBackOffice } from "@/server/auth/session";
import { getBookingRules, getLoginCutoffHour, getOfferedCurrencies, listBlackouts } from "@/server/settings";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/server/money";
import { addBlackoutAction, removeBlackoutAction, setCurrenciesAction, setCutoffHourAction, setWindowAction } from "../platform-actions";

export const metadata: Metadata = { title: "Booking rules" };

const dayMonth = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
const full = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(d);

export default async function SettingsPage() {
  await requireBackOffice("settings.manage");
  const [{ windowDays }, rules, cutoffHour, offered] = await Promise.all([getBookingRules(), listBlackouts(), getLoginCutoffHour(), getOfferedCurrencies()]);
  const lastDay = addDays(businessToday(), windowDays);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Booking rules" description="Applied on the server to every partner request. The partner calendar only offers dates these rules allow." />

      <Panel title="Booking window">
        <p className="mb-5 text-sm text-body">
          Partners can book up to <strong>{windowDays} days</strong> ahead. Today that means stays ending on or before{" "}
          <strong>{full(lastDay)}</strong>.
        </p>
        <ActionForm action={setWindowAction} className="flex flex-wrap items-end gap-3">
          <Field label="Days ahead" name="days" className="w-40">
            <input name="days" type="number" min={7} max={365} defaultValue={windowDays} required className="input" />
          </Field>
          <SubmitButton variant="secondary" pendingLabel="Saving">Save window</SubmitButton>
        </ActionForm>
      </Panel>

      <Panel title="Currencies" className="mt-6">
        <p className="mb-5 text-sm text-body">
          Prices, balances and deposits are in <strong>{DEFAULT_CURRENCY}</strong> (Tunisian dinar). Turn on another currency only if you price some
          products in it: partners then hold a separate balance in that currency. Nothing is converted automatically.
        </p>
        <ActionForm action={setCurrenciesAction} className="space-y-4">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {CURRENCIES.map((c) => (
              <label key={c} className="flex items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  name="currencies"
                  value={c}
                  defaultChecked={offered.includes(c)}
                  disabled={c === DEFAULT_CURRENCY}
                  className="size-4 accent-[var(--color-brand)]"
                />
                {c}
                {c === DEFAULT_CURRENCY && <span className="text-muted">(always on)</span>}
              </label>
            ))}
          </div>
          <SubmitButton variant="secondary" pendingLabel="Saving">Save currencies</SubmitButton>
        </ActionForm>
      </Panel>

      <Panel title="Partner sign-in" className="mt-6">
        <p className="mb-5 text-sm text-body">
          Every partner sign-in waits for your approval under <strong>Partners → Sign-in requests</strong>. An approved session ends at{" "}
          <strong>{String(cutoffHour).padStart(2, "0")}:00 Tunis time</strong> the same day; a sign-in approved after that hour lasts one hour.
        </p>
        <ActionForm action={setCutoffHourAction} className="flex flex-wrap items-end gap-3">
          <Field label="Sessions end at (hour, Tunis time)" name="hour" className="w-64">
            <input name="hour" type="number" min={1} max={23} defaultValue={cutoffHour} required className="input" />
          </Field>
          <SubmitButton variant="secondary" pendingLabel="Saving">Save end time</SubmitButton>
        </ActionForm>
      </Panel>

      <Panel title="Closed periods" className="mt-6" flush>
        <p className="px-6 pt-5 text-sm text-body">
          No night inside a closed period can be booked. A guest may still check out on its first day or check in the day after it ends.
        </p>
        {rules.length === 0 ? (
          <EmptyState title="No closed period" />
        ) : (
          <ul className="mt-3 divide-y divide-line-soft">
            {rules.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="font-semibold">{r.label}</p>
                  <p className="text-sm text-muted">
                    {r.recurring ? `${dayMonth(r.startDate)} – ${dayMonth(r.endDate)}, every year` : `${full(r.startDate)} – ${full(r.endDate)}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {r.recurring && <Badge tone="navy">Every year</Badge>}
                  <ConfirmAction
                    trigger="Remove"
                    triggerVariant="ghost"
                    title={`Remove “${r.label}”?`}
                    description="Partners can immediately request nights in this period."
                    confirmLabel="Remove period"
                    confirmVariant="danger"
                    action={removeBlackoutAction}
                    hidden={{ id: r.id }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-line-soft p-6">
          <h3 className="mb-4 text-base font-semibold">Add a closed period</h3>
          <ActionForm action={addBlackoutAction} className="space-y-4" resetOnSuccess>
            <Field label="Name" name="label">
              <input name="label" required minLength={2} maxLength={120} placeholder="Eid al-Adha" className="input" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First closed night" name="startDate">
                <input name="startDate" type="date" required defaultValue={formatDateOnly(businessToday())} className="input" />
              </Field>
              <Field label="Last closed night" name="endDate">
                <input name="endDate" type="date" required className="input" />
              </Field>
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="recurring" className="size-4 accent-[var(--color-brand)]" />
              Repeat every year on the same dates
            </label>
            <SubmitButton pendingLabel="Adding">Add closed period</SubmitButton>
          </ActionForm>
        </div>
      </Panel>
    </div>
  );
}
