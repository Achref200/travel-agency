import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** No 0/O/1/I/L — codes get read over the phone and typed from paper. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** Partner booking reference, e.g. MB-7K3Q9X. */
export const bookingReference = () => `MB-${randomCode(6)}`;
/** Voucher code printed under the QR, e.g. MV-4K7Q-9XTP. */
export const voucherCode = () => `MV-${randomCode(4)}-${randomCode(4)}`;
/** Partner account code, e.g. P-4K7QX. */
export const partnerCode = () => `P-${randomCode(5)}`;

/** Unguessable URL-safe token for links and session cookies (256 bits). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Tokens are stored hashed so a database leak cannot be replayed. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hmac(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
