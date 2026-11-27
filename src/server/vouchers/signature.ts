import { absoluteUrl } from "@/config/site";
import { hmac, safeEqual } from "@/server/codes";

/**
 * A voucher QR is `/v/<code>?s=<signature>` where the signature is an HMAC of
 * the voucher's id and nonce under VOUCHER_SECRET. Consequences:
 *  - a forged PDF with an invented or copied code fails verification;
 *  - the database stores no secret, so a DB leak cannot mint valid QRs;
 *  - rotating the nonce invalidates every copy of a printed voucher.
 * Single use is enforced separately, by the database status.
 */
function secret(): string {
  const value = process.env.VOUCHER_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("VOUCHER_SECRET must be set (32+ characters) in production.");
  }
  return "dev-only-voucher-secret-change-me-0000";
}

export function voucherSignature(voucherId: string, nonce: string): string {
  return hmac(secret(), `voucher:${voucherId}:${nonce}`).slice(0, 32);
}

export function isGenuineSignature(voucherId: string, nonce: string, signature: string | null | undefined): boolean {
  if (!signature) return false;
  return safeEqual(voucherSignature(voucherId, nonce), signature);
}

export function voucherUrl(code: string, voucherId: string, nonce: string): string {
  return absoluteUrl(`/v/${encodeURIComponent(code)}?s=${voucherSignature(voucherId, nonce)}`);
}
