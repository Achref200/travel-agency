/**
 * Money is an integer number of minor units (cents) plus an ISO currency.
 * Floats never enter the ledger: the catalogue still stores prices as Float,
 * so they are converted exactly once, at the boundary, with `toCents`.
 */

export const DEFAULT_CURRENCY = "EUR";

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) throw new Error(`Invalid amount: ${amount}`);
  return Math.round(amount * 100);
}

/** Parse user input such as "1 250,50" or "1250.5" into cents. */
export function parseAmountToCents(input: string): number | null {
  const cleaned = input.trim().replace(/[\s ']/g, "");
  if (!/^-?\d+([.,]\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.replace(",", ".").split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  const cents = Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? sign * cents : null;
}

export function formatMoney(cents: number, currency = DEFAULT_CURRENCY, locale = "en-GB"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
