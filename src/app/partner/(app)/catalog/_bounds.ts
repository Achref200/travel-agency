import "server-only";
import { addDays, blockedDays, businessToday, formatDateOnly } from "@/server/availability";
import { getBookingRules } from "@/server/settings";

/** What the date picker may offer: today … today + window, minus blackouts. */
export async function bookingBounds() {
  const { windowDays, rules } = await getBookingRules();
  const today = businessToday();
  const last = addDays(today, windowDays);
  return {
    first: formatDateOnly(today),
    last: formatDateOnly(last),
    blocked: blockedDays(today, last, rules),
    windowDays,
  };
}
