"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Sheet } from "@/components/app/Sheet";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { BOOKING_STATUS, StatusBadge, buttonStyles } from "@/components/app/ui";
import { approveBookingAction, rejectBookingAction } from "@/app/admin/(protected)/platform-actions";

export type QuickReservation = {
  reference: string;
  status: string;
  productName: string;
  partner: string;
  dates: string;
  room: string | null;
  guests: string;
  leadGuest: string;
  guestPhone: string | null;
  notes: string | null;
  quoted: string;
  quotedPlain: string;
  available: string;
  requestedAgo: string;
};

/**
 * Review and decide a reservation request in a side sheet, without leaving
 * the list: the facts needed to decide, then Confirm (optionally at another
 * price) or Decline (optional reason). The full page stays one link away.
 */
export function ReservationQuickView({ r, canDecide, trigger }: { r: QuickReservation; canDecide: boolean; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"view" | "decline">("view");
  const pending = r.status === "PENDING";

  const row = (label: string, value: ReactNode) =>
    value ? (
      <div className="flex justify-between gap-4 border-b border-line-soft py-2.5 text-sm last:border-0">
        <dt className="text-muted">{label}</dt>
        <dd className="text-end font-medium text-ink">{value}</dd>
      </div>
    ) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setMode("view");
      }}
      trigger={trigger}
      title={r.reference}
      description={`${r.partner} · requested ${r.requestedAgo}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-semibold leading-snug">{r.productName}</p>
        <StatusBadge map={BOOKING_STATUS} status={r.status} />
      </div>
      <dl className="mt-4">
        {row("Dates", r.dates)}
        {row("Room", r.room)}
        {row("Guests", r.guests)}
        {row("Lead guest", r.leadGuest)}
        {row("Guest phone", r.guestPhone)}
        {row("Partner notes", r.notes)}
        {row("Quoted", <span className="tabular-nums">{r.quoted}</span>)}
        {row("Partner can still spend", <span className="tabular-nums">{r.available}</span>)}
      </dl>

      {pending && canDecide && mode === "view" && (
        <ActionForm action={approveBookingAction} onSuccess={() => setOpen(false)} className="mt-6 space-y-4 rounded-md border border-line p-4">
          <input type="hidden" name="reference" value={r.reference} />
          <Field label="Final price" name="finalPrice" hint={`Leave empty to charge the quoted ${r.quoted}.`} optional>
            <input name="finalPrice" inputMode="decimal" placeholder={r.quotedPlain} className="input" />
          </Field>
          <div className="flex flex-wrap gap-2">
            <SubmitButton pendingLabel="Confirming" className="flex-1">
              Confirm and send voucher
            </SubmitButton>
            <button type="button" onClick={() => setMode("decline")} className={buttonStyles.dangerOutline}>
              Decline
            </button>
          </div>
        </ActionForm>
      )}

      {pending && canDecide && mode === "decline" && (
        <ActionForm action={rejectBookingAction} onSuccess={() => setOpen(false)} className="mt-6 space-y-4 rounded-md border border-danger/30 p-4">
          <input type="hidden" name="reference" value={r.reference} />
          <p className="text-sm text-body">The {r.quoted} hold is released and the partner receives your reason by email.</p>
          <Field label="Reason shown to the partner" name="reason" optional>
            <textarea name="reason" rows={3} maxLength={1000} placeholder="The hotel is fully booked on these dates." className="input" />
          </Field>
          <div className="flex gap-2">
            <SubmitButton variant="danger" pendingLabel="Declining" className="flex-1">
              Decline request
            </SubmitButton>
            <button type="button" onClick={() => setMode("view")} className={buttonStyles.ghost}>
              Back
            </button>
          </div>
        </ActionForm>
      )}

      <Link href={`/admin/reservations/${r.reference}`} className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-ink underline-offset-4 hover:underline">
        Open full reservation <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </Sheet>
  );
}
