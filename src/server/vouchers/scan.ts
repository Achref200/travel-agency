/**
 * Pure helpers for the voucher scan flow: where a scanned QR goes, and what
 * the desk is told about the voucher. No I/O, so they are unit-tested.
 */

export type VerdictTone = "good" | "bad" | "warn";
export type Verdict = { tone: VerdictTone; title: string; body?: string };

/** The standalone, staff-only page a scanned QR lands on. */
export const SCAN_PAGE = "/admin/scan";

/**
 * Same-origin path of the scan page for a voucher. Always a path, never an
 * absolute URL: behind Hostinger's proxy the request URL carries the internal
 * bind address (0.0.0.0:PORT), so anything built from it sends phones to a
 * host they cannot reach.
 */
export function scanPath(code: string, signature?: string | null): string {
  const q = new URLSearchParams({ code: code.trim().slice(0, 20) });
  if (signature) q.set("s", signature.slice(0, 64));
  return `${SCAN_PAGE}?${q.toString()}`;
}

/** Admin sign-in that returns to this voucher's scan page afterwards. */
export function scanLoginPath(code: string, signature?: string | null): string {
  return `/admin/login?${new URLSearchParams({ next: scanPath(code, signature) }).toString()}`;
}

/**
 * The one-line answer the desk needs. `genuine` is true for a matching QR
 * signature, false for a wrong one (forged or tampered), null for a typed code.
 */
export function voucherVerdict(
  voucher: { status: "ISSUED" | "REDEEMED" | "REVOKED"; redeemedAt: Date | null; revokedReason: string | null },
  genuine: boolean | null,
  formatDate: (d: Date) => string,
): Verdict {
  if (genuine === false)
    return { tone: "bad", title: "Forged or altered QR code", body: "The code exists but this QR was not issued by Marwen Travel. Do not accept it. The attempt is logged." };
  if (voucher.status === "REDEEMED")
    return {
      tone: "bad",
      title: "Already used",
      body: `${voucher.redeemedAt ? `Used on ${formatDate(voucher.redeemedAt)}. ` : ""}A voucher is valid once — do not accept it again.`,
    };
  if (voucher.status === "REVOKED") return { tone: "bad", title: "Revoked", body: voucher.revokedReason ?? "The reservation was cancelled." };
  if (genuine === null)
    return { tone: "warn", title: "Valid — typed code", body: "The code was entered by hand, so the QR was not checked. Compare the details below with the printed voucher." };
  return { tone: "good", title: "Valid voucher", body: "Genuine QR, never used. Check the guest’s passport against the lead guest name, then mark it as used." };
}

/** Only an issued voucher whose QR is not known to be forged can be marked used. */
export function canRedeemVoucher(status: string, genuine: boolean | null): boolean {
  return status === "ISSUED" && genuine !== false;
}
