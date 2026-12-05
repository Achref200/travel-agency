/**
 * Booking-date rules, kept pure so every edge case is unit-tested.
 *
 * Dates are calendar days represented as UTC-midnight `Date`s (MySQL DATE).
 * "Today" is the Istanbul calendar day — Marwen operates there, and a partner
 * in another timezone must not be able to book a day that has already started.
 *
 * Rules:
 * - Nothing in the past; nothing beyond `windowDays` from today (hotel rates
 *   move with events, so Marwen only sells a rolling window, 90 days default).
 * - A hotel stay is the nights start … end-1; check-out day is not a night.
 * - A stay is refused if ANY of its nights falls in a blackout period. With
 *   the default 28 Dec – 2 Jan period, a stay may check out on 28 Dec and
 *   check in on 3 Jan, but no night from 28 Dec to 2 Jan can be sold.
 */

export const BUSINESS_TIMEZONE = "Europe/Istanbul";
export const DEFAULT_WINDOW_DAYS = 90;
export const MAX_NIGHTS = 30;

const DAY_MS = 86_400_000;

export type BlackoutRule = {
  label: string;
  startDate: Date;
  endDate: Date; // inclusive
  recurring: boolean;
};

export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || formatDateOnly(date) !== value ? null : date;
}

export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/** The current calendar day in Istanbul, as a UTC-midnight Date. */
export function businessToday(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parseDateOnly(parts)!;
}

/** Month*100+day, so recurring ranges compare as plain numbers. */
const monthDay = (d: Date) => (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

export function blackoutFor(date: Date, rules: readonly BlackoutRule[]): BlackoutRule | undefined {
  return rules.find((rule) => {
    if (!rule.recurring) return date >= rule.startDate && date <= rule.endDate;
    const day = monthDay(date);
    const start = monthDay(rule.startDate);
    const end = monthDay(rule.endDate);
    // A range like 12-28 → 01-02 wraps over New Year.
    return start <= end ? day >= start && day <= end : day >= start || day <= end;
  });
}

export type StayInput = {
  start: Date;
  /** Check-out day for hotels; omitted for single-day products (tours). */
  end?: Date | null;
  today: Date;
  windowDays: number;
  rules: readonly BlackoutRule[];
  maxNights?: number;
};

export type StayCheck =
  | { ok: true; nights: number | null }
  | { ok: false; code: "past" | "too_far" | "invalid_range" | "too_long"; message: string }
  | { ok: false; code: "blackout"; message: string; date: string };

export function checkStay({
  start,
  end,
  today,
  windowDays,
  rules,
  maxNights = MAX_NIGHTS,
}: StayInput): StayCheck {
  const lastBookable = addDays(today, windowDays);

  if (start < today) {
    return { ok: false, code: "past", message: "The date is in the past." };
  }

  // Single-day product: the day itself must be open.
  if (!end) {
    if (start > lastBookable) return tooFar(windowDays);
    const rule = blackoutFor(start, rules);
    return rule ? blocked(start, rule) : { ok: true, nights: null };
  }

  const nights = daysBetween(start, end);
  if (nights < 0) {
    return { ok: false, code: "invalid_range", message: "Check-out cannot be before check-in." };
  }
  // Same-day use (check-in = check-out): no night is spent, so the day itself
  // must be open, like a single-day product. It is billed as one night.
  if (nights === 0) {
    if (start > lastBookable) return tooFar(windowDays);
    const rule = blackoutFor(start, rules);
    return rule ? blocked(start, rule) : { ok: true, nights: 0 };
  }
  if (nights > maxNights) {
    return { ok: false, code: "too_long", message: `A stay can be at most ${maxNights} nights.` };
  }
  if (end > lastBookable) return tooFar(windowDays);

  for (let i = 0; i < nights; i++) {
    const night = addDays(start, i);
    const rule = blackoutFor(night, rules);
    if (rule) return blocked(night, rule);
  }
  return { ok: true, nights };
}

function tooFar(windowDays: number): StayCheck {
  return {
    ok: false,
    code: "too_far",
    message: `Bookings open up to ${windowDays} days ahead.`,
  };
}

function blocked(date: Date, rule: BlackoutRule): StayCheck {
  return {
    ok: false,
    code: "blackout",
    date: formatDateOnly(date),
    message: `${formatDateOnly(date)} is closed for booking (${rule.label}).`,
  };
}

/** Every closed day between two dates (inclusive) — feeds the date picker. */
export function blockedDays(from: Date, to: Date, rules: readonly BlackoutRule[]): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (blackoutFor(d, rules)) days.push(formatDateOnly(d));
  }
  return days;
}
