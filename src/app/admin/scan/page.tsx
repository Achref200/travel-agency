import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { siteConfig } from "@/config/site";
import { getBackOffice } from "@/server/auth/session";
import { lookupVoucher } from "@/server/vouchers/vouchers";
import { canRedeemVoucher, scanLoginPath, voucherVerdict } from "@/server/vouchers/scan";
import { UnknownCode, VoucherCheck } from "@/components/admin/VoucherCheck";
import { VoucherLookupForm, VoucherReservation, VoucherVerdict, voucherDate } from "@/components/admin/VoucherVerdict";

export const metadata: Metadata = { title: "Voucher check", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Where a scanned voucher QR lands: a full-screen check for the phone at the
 * desk, outside the back-office shell. Verdict first, then the reservation to
 * compare with the paper and the passport. Staff only; the domain call
 * (`lookupVoucher`) enforces the permission again.
 */
export default async function ScanVoucherPage({ searchParams }: { searchParams: Promise<{ code?: string; s?: string }> }) {
  const { code = "", s } = await searchParams;
  const actor = await getBackOffice();
  if (!actor) redirect(scanLoginPath(code, s));

  const found = code ? await lookupVoucher(actor, code, s) : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between border-b border-line-soft pb-4">
        <span className="text-base font-semibold text-ink">{siteConfig.name}</span>
        <span className="text-sm text-muted">Voucher check</span>
      </header>

      {found ? (
        <>
          <h1 className="mt-6 mb-4 text-2xl font-bold tabular-nums text-ink">{found.voucher.code}</h1>
          <Result found={found} signature={s} />
          <VoucherReservation voucher={found.voucher} />
        </>
      ) : (
        <>
          <h1 className="mt-6 mb-4 text-2xl font-bold text-ink">{code ? code.toUpperCase() : "Check a voucher"}</h1>
          <VoucherVerdict tone="bad" title={code ? "Unknown voucher" : "Enter a voucher code"} body={code ? "No voucher has this code. Do not accept it." : "Scan the QR on the voucher, or type the code printed under it."} />
          {code && <UnknownCode code={code.toUpperCase()} />}
        </>
      )}

      <VoucherLookupForm action="/admin/scan" />

      <footer className="mt-auto pt-8 text-center text-sm text-muted">
        <Link href="/admin/vouchers" className="underline-offset-4 hover:underline">
          Open the back office
        </Link>
      </footer>
    </main>
  );
}

function Result({ found, signature }: { found: NonNullable<Awaited<ReturnType<typeof lookupVoucher>>>; signature?: string }) {
  const { voucher, genuine } = found;
  const verdict = voucherVerdict(voucher, genuine, voucherDate);
  return (
    <>
      <VoucherVerdict {...verdict} />
      <VoucherCheck verdict={verdict} canRedeem={canRedeemVoucher(voucher.status, genuine)} code={voucher.code} signature={signature} guest={voucher.booking.leadGuestName} />
    </>
  );
}
