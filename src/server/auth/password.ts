import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * scrypt in the historical `salt:hash` hex format, so admin hashes created
 * before the User table existed keep verifying after the migration.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  const [salt, hash] = (stored ?? "").split(":");
  if (!salt || !hash || !/^[0-9a-f]+$/i.test(hash)) return false;
  const expected = Buffer.from(hash, "hex");
  const test = scryptSync(password, salt, expected.length || 64);
  return test.length === expected.length && timingSafeEqual(test, expected);
}

/**
 * Burn the same CPU as a real check when the account does not exist, so login
 * timing does not reveal which emails are registered.
 */
const DUMMY_HASH = hashPassword(randomBytes(12).toString("hex"));
export function burnPasswordCheck(password: string): void {
  verifyPassword(password, DUMMY_HASH);
}

export const PASSWORD_MIN_LENGTH = 12;

/** Returns a human-readable problem, or null when the password is acceptable. */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > 200) return "Use at most 200 characters.";
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return "Mix letters and numbers.";
  }
  if (/^(.)\1+$/.test(password)) return "Avoid repeating a single character.";
  const local = email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && password.toLowerCase().includes(local)) {
    return "Do not include your email address.";
  }
  return null;
}
