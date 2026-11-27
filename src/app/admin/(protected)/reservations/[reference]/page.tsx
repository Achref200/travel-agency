import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Download } from "lucide-react";
import { BalanceTicket } from "@/components/app/BalanceTicket";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { Field } from "@/components/app/forms";
import { BOOKING_STATUS, ButtonLink, Details, Panel, StatusBadge, VOUCHER_STATUS } from "@/components/app/ui";
import { formatDateOnly } from "@/server/availability";
import { getBookingForActor } from "@/server/bookings";
import { requireBackOffice } from "@/server/auth/session";
import { getBalance, LEDGER_LABELS } from "@/server/ledger";
import { formatMoney } from "@/server/money";
import { approveBookingAction, cancelBookingAction, rejectBookingAction } from "../../platform-actions";

export const metadata: Metadata = { title: "Reservation" };

const ROOM_LABELS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function AdminReservationPage({ params }: { params: Promise<{ reference: string }> }) {
  const actor = await requireBackOffice();
  const { reference } = await params;
  const b = await getBookingForActor(actor, reference);
  if (!b) notFound();
  const balance = await getBalance(b.partnerId);
  const hotel = b.productType === "HOTEL";
  const quoted = formatMoney(b.quotedCents, b.currency);

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin/reservations" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> Reservations
      </Link>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {b.reference} requested {when(b.createdAt)} by{" "}
            <Link href={`/admin/partners/${b.partnerId}`} className="font-semibold text-ink underline-offset-4 hover:underline">
              {b.partner.companyName}
            </Link>
          </p>
          <h1 className="mt-1 text-[1.75rem] font-bold leading-tight">{b.productName}</h1>
          <div className="mt-3">
            <StatusBadge map={BOOKING_STATUS} status={b.status} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {b.status === "PENDING" && (
            <>
              <ConfirmAction
                trigger="Decline"
                triggerVariant="dangerOutline"
                title={`Decline ${b.reference}?`}
                description={`The ${quoted} hold is released and ${b.partner.companyName} receives an email with your reason.`}
                confirmLabel="Decline request"
                confirmVariant="danger"
                action={rejectBookingAction}
                hidden={{ reference: b.reference }}
                reason={{ label: "Reason shown to the partner (optional)", placeholder: "The hotel is fully booked on these dates." }}
              />
              <ConfirmAction
                trigger="Confirm reservation"
                triggerVariant="primary"
                title={`Confirm ${b.reference}?`}
                description={
                  <>
                    The partner is charged, a single-use voucher is issued and emailed to {b.partner.user.email}. Only confirm once the provider has
                    confirmed availability.
                  </>
                }
                confirmLabel="Confirm and send voucher"
                action={approveBookingAction}
                hidden={{ reference: b.reference }}
              >
                <Field label="Final price" name="finalPrice" hint={`Leave empty to charge the quoted ${quoted}.`}>
                  <input name="finalPrice" inputMode="decimal" placeholder={(b.quotedCents / 100).toFixed(2)} className="input" />
                </Field>
              </ConfirmAction>
            </>
          )}
          {b.status === "APPROVED" && b.voucher?.status !== "REDEEMED" && (
            <ConfirmAction
              trigger="Cancel reservation"
              triggerVariant="dangerOutline"
              title={`Cancel ${b.reference}?`}
              description={`${formatMoney(b.finalCents ?? b.quotedCents, b.currency)} is refunded to ${b.partner.companyName} and voucher ${b.voucher?.code} stops working immediately, printed copies included.`}
              confirmLabel="Cancel and refund"
              confirmVariant="danger"
              action={cancelBookingAction}
              hidden={{ reference: b.reference }}
              reason={{ label: "Reason shown to the partner", required: true, placeholder: "Hotel closed for renovation." }}
            />
          )}
          {b.voucher && b.voucher.status !== "REVOKED" && b.status === "APPROVED" && (
            <ButtonLink href={`/partner/bookings/${b.reference}/voucher`} prefetch={false}>
              <Download className="size-4" aria-hidden /> Voucher PDF
            </ButtonLink>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-6">
          <Panel title="Reservation">
            <Details
              items={[
                [hotel ? "Check-in" : "Date", formatDateOnly(b.startDate)],
                ["Check-out", b.endDate ? formatDateOnly(b.endDate) : null],
                ["Nights", b.nights],
                ["Room", hotel && b.roomType ? `${ROOM_LABELS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
                ["Guests", `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`],
                ["Lead guest", b.leadGuestName],
                ["Guest phone", b.leadGuestPhone],
                ["Other guests", b.guestNames],
                ["Partner notes", b.notes],
                ["Unit price", `${formatMoney(b.unitPriceCents, b.currency)}${hotel ? " per room per night" : ""}`],
                ["Quoted", quoted],
                ["Charged", b.finalCents != null ? formatMoney(b.finalCents, b.currency) : null],
                ["Decline reason", b.rejectionReason],
                ["Cancellation reason", b.cancelReason],
              ]}
            />
          </Panel>

          {b.voucher && (
            <Panel title="Voucher">
              <Details
                items={[
                  ["Code", <span key="c" className="font-semibold tabular-nums">{b.voucher.code}</span>],
                  ["Status", <StatusBadge key="s" map={VOUCHER_STATUS} status={b.voucher.status} />],
                  ["Issued", when(b.voucher.issuedAt)],
                  ["Used", b.voucher.redeemedAt ? when(b.voucher.redeemedAt) : null],
                  ["Revoked", b.voucher.revokedAt ? `${when(b.voucher.revokedAt)} — ${b.voucher.revokedReason ?? ""}` : null],
                ]}
              />
            </Panel>
          )}

          {b.ledger.length > 0 && (
            <Panel title="Money movements">
              <ul className="space-y-2 text-sm">
                {b.ledger.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span>
                      {LEDGER_LABELS[e.type]} <span className="text-muted">· {when(e.createdAt)}</span>
                    </span>
                    <span className="tabular-nums">{formatMoney(e.amountCents, e.currency)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title={`${b.partner.companyName} (${b.partner.code})`}>
            <Details
              items={[
                ["Contact", b.partner.contactName],
                ["Phone", b.partner.phone],
                ["Email", b.partner.user.email],
              ]}
            />
          </Panel>
          <BalanceTicket balance={balance} partnerLabel={b.status === "PENDING" ? `This request holds ${quoted}` : undefined} />
        </div>
      </div>
    </div>
  );
}
