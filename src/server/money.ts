/**
 * Money is an integer number of minor units (cents) plus an ISO currency.
 * Floats never enter the ledger: the catalogue still stores prices as Float,
 * so they are converted exactly once, at the boundary, with `toCents`.
 */

/**
 * Currencies the platform knows. Each product is priced in one of them, and a
 * partner holds one prepaid balance ("wallet") per currency: a TND booking is
 * paid only from TND, a EUR booking only from EUR. Nothing is converted at
 * booking time. Which of them Marwen offers is a setting (`money.currencies`,
 * Administration → Booking rules); the Tunisian dinar is the default.
 */
export const CURRENCIES = ["TND", "EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = "TND";

export function isCurrency(value: unknown): value is Currency {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);
}

/** Read a stored currency code; anything unexpected falls back to the default. */
export function toCurrency(value: unknown): Currency {
  return isCurrency(value) ? value : DEFAULT_CURRENCY;
}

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

export function formatMoney(cents: number, currency: string = DEFAULT_CURRENCY, locale = "en-GB"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Hotel total in cents: nightly rate × nights × rooms. A same-day stay
 * (0 nights, day use) is billed as one night.
 */
export function hotelTotalCents(unitCents: number, nights: number, rooms: number): number {
  return unitCents * Math.max(nights, 1) * rooms;
}
