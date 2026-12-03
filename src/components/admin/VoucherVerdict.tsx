import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { Details, Panel, StatusBadge, VOUCHER_STATUS } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { PRODUCT_LABEL, scheduleRows } from "@/server/booking-schedule";
import type { VoucherLookup } from "@/server/vouchers/vouchers";
import type { Verdict } from "@/server/vouchers/scan";

const ROOM_LABELS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };

export const voucherDate = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

/** The verdict as a banner that stays on the page after the result card closes. */
export function VoucherVerdict({ tone, title, body }: Verdict) {
  const Icon = tone === "good" ? CircleCheck : tone === "bad" ? CircleX : CircleAlert;
  return (
    <div
      role="status"
      className={cn(
        "flex gap-4 rounded-md border-2 p-5",
        tone === "good" && "border-success bg-success/5",
        tone === "bad" && "border-danger bg-danger/5",
        tone === "warn" && "border-gold bg-gold-soft/40",
      )}
    >
      <Icon className={cn("mt-0.5 size-7 shrink-0", tone === "good" && "text-success", tone === "bad" && "text-danger", tone === "warn" && "text-gold-deep")} aria-hidden />
      <div>
        <p className="text-xl font-bold text-ink">{title}</p>
        {body && <p className="mt-1 text-base text-body">{body}</p>}
      </div>
    </div>
  );
}

/** What staff compare with the paper voucher and the guest's passport. */
export function VoucherReservation({ voucher }: { voucher: NonNullable<VoucherLookup>["voucher"] }) {
  const b = voucher.booking;
  return (
    <Panel title="Reservation" className="mt-6">
      <Details
        items={[
          ["Lead guest", <span key="g" className="text-lg font-semibold">{b.leadGuestName}</span>],
          ["Guests", `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`],
          [PRODUCT_LABEL[b.productType], b.productName],
          ["Room", b.roomType ? `${ROOM_LABELS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
          ...scheduleRows(b),
          ["Booked by", `${b.partner.companyName} (${b.partner.code})`],
          ["Voucher status", <StatusBadge key="s" map={VOUCHER_STATUS} status={voucher.status} />],
          ["Reservation", <Link key="r" href={`/admin/reservations/${b.reference}`} className="underline-offset-4 hover:underline">{b.reference}</Link>],
        ]}
      />
    </Panel>
  );
}

/** Type a code by hand when the QR will not scan. */
export function VoucherLookupForm({ action }: { action: string }) {
  return (
    <form action={action} className="mt-8 flex gap-2 border-t border-line-soft pt-6">
      <label className="sr-only" htmlFor="code">Voucher code</label>
      <input id="code" name="code" placeholder="MV-XXXX-XXXX" autoComplete="off" className="input uppercase" />
      <button type="submit" className="h-12 shrink-0 rounded-sm border border-ink px-5 text-base font-medium hover:bg-soft">
        Check code
      </button>
    </form>
  );
}
