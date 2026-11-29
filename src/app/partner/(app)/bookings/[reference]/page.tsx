import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Download } from "lucide-react";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { BOOKING_STATUS, ButtonLink, Details, Panel, StatusBadge, VOUCHER_STATUS } from "@/components/app/ui";
import { scheduleRows } from "@/server/booking-schedule";
import { getBookingForActor } from "@/server/bookings";
import { requirePartner } from "@/server/auth/session";
import { LEDGER_LABELS } from "@/server/ledger";
import { formatMoney } from "@/server/money";
import { withdrawBookingAction } from "../../../actions";
import { ArrivalResult } from "@/components/app/ArrivalResult";
import { MessageDesk } from "@/components/partner/MessageDesk";

export const metadata: Metadata = { title: "Reservation" };

const ROOM_LABELS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function PartnerBookingPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ requested?: string }> }) {
  const actor = await requirePartner();
  const [{ reference }, { requested }] = await Promise.all([params, searchParams]);
  const b = await getBookingForActor(actor, reference);
  if (!b) notFound();

  const hotel = b.productType === "HOTEL";
  const amount = b.finalCents ?? b.quotedCents;
  const voucherUsable = b.status === "APPROVED" && b.voucher && b.voucher.status !== "REVOKED";

  const timeline: [string, Date | null, string?][] = [
    ["Request sent", b.createdAt],
    [b.status === "REJECTED" ? "Not confirmed" : "Confirmed", b.decidedAt, b.rejectionReason ?? undefined],
    ["Voucher used", b.voucher?.redeemedAt ?? null],
    ["Cancelled", b.cancelledAt, b.cancelReason ?? undefined],
  ];

  return (
    <>
      <Link href="/partner/bookings" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> All reservations
      </Link>

      {requested && b.status === "PENDING" && (
        <ArrivalResult
          param="requested"
          tone="success"
          title="Request sent"
          body={`${formatMoney(b.quotedCents, b.currency)} is held, not charged. Marwen Travel confirms within the day.`}
        />
      )}
      {requested && b.status === "PENDING" && (
        <div className="mb-6 rounded-md border border-line bg-soft px-5 py-4 text-sm text-ink" role="status">
          Request sent. {formatMoney(b.quotedCents, b.currency)} is held on your balance until Marwen Travel confirms. You will get an email and a notification either way.
        </div>
      )}

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Reservation {b.reference}</p>
          <h1 className="mt-1 text-[1.75rem] font-bold leading-tight">{b.productName}</h1>
          <div className="mt-3">
            <StatusBadge map={BOOKING_STATUS} status={b.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <MessageDesk email={actor.email} reference={b.reference} label="Ask the desk" />
          {voucherUsable && (
            <ButtonLink href={`/partner/bookings/${b.reference}/voucher`} variant="primary" prefetch={false}>
              <Download className="size-4" aria-hidden /> Download voucher
            </ButtonLink>
          )}
          {b.status === "PENDING" && (
            <ConfirmAction
              trigger="Withdraw request"
              triggerVariant="dangerOutline"
              title="Withdraw this request?"
              description={`Marwen Travel stops working on ${b.reference} and the ${formatMoney(b.quotedCents, b.currency)} held on your balance becomes available again.`}
              confirmLabel="Withdraw request"
              confirmVariant="danger"
              action={withdrawBookingAction}
              hidden={{ reference: b.reference }}
              reason={{ label: "Reason (optional)", placeholder: "Client changed plans" }}
            />
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Details">
            <Details
              items={[
                ...scheduleRows(b),
                ["Room", hotel && b.roomType ? `${ROOM_LABELS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
                ["Guests", `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`],
                ["Lead guest", b.leadGuestName],
                ["Guest phone", b.leadGuestPhone],
                ["Other guests", b.guestNames],
                ["Your notes", b.notes],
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
                  ["Revoked", b.voucher.revokedAt ? when(b.voucher.revokedAt) : null],
                ]}
              />
              <p className="mt-5 text-sm text-muted">Valid for one use. It is checked online when presented, so copies and edited files are refused.</p>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title="Price">
            <p className="text-[1.75rem] font-bold tabular-nums">{formatMoney(amount, b.currency)}</p>
            {b.finalCents != null && b.finalCents !== b.quotedCents && (
              <p className="mt-1 text-sm text-muted">Quoted {formatMoney(b.quotedCents, b.currency)}, confirmed at this price by Marwen Travel.</p>
            )}
            {b.ledger.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line-soft pt-4 text-sm">
                {b.ledger.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span className="text-muted">{LEDGER_LABELS[e.type]}</span>
                    <span className="tabular-nums">{formatMoney(e.amountCents, e.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="History">
            <ol className="space-y-4">
              {timeline
                .filter(([, at]) => at)
                .map(([label, at, note]) => (
                  <li key={label} className="text-sm">
                    <p className="font-semibold text-ink">{label}</p>
                    <p className="text-muted">{when(at!)}</p>
                    {note && <p className="mt-1 text-ink">{note}</p>}
                  </li>
                ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
