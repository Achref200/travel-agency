import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/app/forms";
import { Details, PageHeader, Panel, StatusBadge, VOUCHER_STATUS } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { formatDateOnly } from "@/server/availability";
import { requireBackOffice } from "@/server/auth/session";
import { lookupVoucher } from "@/server/vouchers/vouchers";
import { redeemVoucherAction } from "../../platform-actions";

export const metadata: Metadata = { title: "Verify voucher" };
export const dynamic = "force-dynamic";

const ROOM_LABELS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

/**
 * Where a scanned QR lands. Shows the verdict first, in one line, then the
 * reservation so staff can compare it with the paper and the guest's passport.
 */
export default async function VerifyVoucherPage({ searchParams }: { searchParams: Promise<{ code?: string; s?: string }> }) {
  const actor = await requireBackOffice();
  const { code = "", s } = await searchParams;
  const found = code ? await lookupVoucher(actor, code, s) : null;

  if (!found) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Verify a voucher" />
        <Verdict tone="bad" title={code ? `No voucher has the code ${code.toUpperCase()}` : "Enter a voucher code"} body={code ? "Do not accept it. Check the code for typos." : undefined} />
        <LookupForm />
      </div>
    );
  }

  const { voucher, genuine } = found;
  const b = voucher.booking;
  const valid = voucher.status === "ISSUED" && genuine !== false;

  let verdict: { tone: "good" | "bad" | "warn"; title: string; body?: string };
  if (genuine === false) verdict = { tone: "bad", title: "Forged or altered QR code", body: "The code exists but this QR was not issued by Marwen Travel. Do not accept it. The attempt is logged." };
  else if (voucher.status === "REDEEMED") verdict = { tone: "bad", title: "Already used", body: `Used on ${when(voucher.redeemedAt!)}. A voucher is valid once — do not accept it again.` };
  else if (voucher.status === "REVOKED") verdict = { tone: "bad", title: "Revoked", body: voucher.revokedReason ?? "The reservation was cancelled." };
  else if (genuine === null) verdict = { tone: "warn", title: "Valid — typed code", body: "The code was entered by hand, so the QR was not checked. Compare the details below with the printed voucher." };
  else verdict = { tone: "good", title: "Valid voucher", body: "Genuine QR, never used. Check the guest’s passport against the lead guest name, then mark it as used." };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={`Voucher ${voucher.code}`} />
      <Verdict {...verdict} />

      {valid && (
        <ActionForm action={redeemVoucherAction} className="mt-5">
          <input type="hidden" name="code" value={voucher.code} />
          {s && <input type="hidden" name="s" value={s} />}
          <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Marking as used">
            Mark as used
          </SubmitButton>
        </ActionForm>
      )}

      <Panel title="Reservation" className="mt-6">
        <Details
          items={[
            ["Lead guest", <span key="g" className="text-lg font-semibold">{b.leadGuestName}</span>],
            ["Guests", `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`],
            [b.productType === "HOTEL" ? "Hotel" : "Experience", b.productName],
            ["Room", b.roomType ? `${ROOM_LABELS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
            [b.productType === "HOTEL" ? "Check-in" : "Date", formatDateOnly(b.startDate)],
            ["Check-out", b.endDate ? formatDateOnly(b.endDate) : null],
            ["Booked by", `${b.partner.companyName} (${b.partner.code})`],
            ["Voucher status", <StatusBadge key="s" map={VOUCHER_STATUS} status={voucher.status} />],
            ["Reservation", <Link key="r" href={`/admin/reservations/${b.reference}`} className="underline-offset-4 hover:underline">{b.reference}</Link>],
          ]}
        />
      </Panel>

      <LookupForm />
    </div>
  );
}

function Verdict({ tone, title, body }: { tone: "good" | "bad" | "warn"; title: string; body?: string }) {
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

function LookupForm() {
  return (
    <form action="/admin/vouchers/verify" className="mt-8 flex gap-2 border-t border-line-soft pt-6">
      <label className="sr-only" htmlFor="code">Voucher code</label>
      <input id="code" name="code" placeholder="MV-XXXX-XXXX" autoComplete="off" className="input uppercase" />
      <button type="submit" className="h-12 shrink-0 rounded-sm border border-ink px-5 text-base font-medium hover:bg-soft">
        Check code
      </button>
    </form>
  );
}
