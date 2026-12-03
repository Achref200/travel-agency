import type { Metadata } from "next";
import { PageHeader } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";
import { lookupVoucher } from "@/server/vouchers/vouchers";
import { canRedeemVoucher, voucherVerdict } from "@/server/vouchers/scan";
import { UnknownCode, VoucherCheck } from "@/components/admin/VoucherCheck";
import { VoucherLookupForm, VoucherReservation, VoucherVerdict, voucherDate } from "@/components/admin/VoucherVerdict";

export const metadata: Metadata = { title: "Verify voucher" };
export const dynamic = "force-dynamic";

/**
 * Manual lookup inside the back office (typed codes, links from the voucher
 * list and search). A scanned QR lands on the standalone /admin/scan instead.
 */
export default async function VerifyVoucherPage({ searchParams }: { searchParams: Promise<{ code?: string; s?: string }> }) {
  const actor = await requireBackOffice();
  const { code = "", s } = await searchParams;
  const found = code ? await lookupVoucher(actor, code, s) : null;

  if (!found) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Verify a voucher" />
        <VoucherVerdict tone="bad" title={code ? `No voucher has the code ${code.toUpperCase()}` : "Enter a voucher code"} body={code ? "Do not accept it. Check the code for typos." : undefined} />
        {code && <UnknownCode code={code.toUpperCase()} />}
        <VoucherLookupForm action="/admin/vouchers/verify" />
      </div>
    );
  }

  const { voucher, genuine } = found;
  const verdict = voucherVerdict(voucher, genuine, voucherDate);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={`Voucher ${voucher.code}`} />
      <VoucherVerdict {...verdict} />
      <VoucherCheck verdict={verdict} canRedeem={canRedeemVoucher(voucher.status, genuine)} code={voucher.code} signature={s} guest={voucher.booking.leadGuestName} />
      <VoucherReservation voucher={voucher} />
      <VoucherLookupForm action="/admin/vouchers/verify" />
    </div>
  );
}
