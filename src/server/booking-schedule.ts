import type { PartnerBooking } from "@prisma/client";
import { formatDateOnly } from "@/server/availability";

type ScheduleFields = Pick<PartnerBooking, "productType" | "startDate" | "endDate" | "nights"> &
  Partial<Pick<PartnerBooking, "pickupTime" | "flightNumber" | "luggage" | "vehicleName" | "returnDate" | "returnTime">>;

/**
 * The "when and how" rows of a reservation, for every detail view (admin,
 * partner, voucher check). Hotels show the stay, experiences the day,
 * transfers the pick-up, flight, vehicle, bags and optional return.
 */
export function scheduleRows(b: ScheduleFields): [string, string | number | null][] {
  if (b.productType === "TRANSFER") {
    return [
      ["Pick-up", `${formatDateOnly(b.startDate)}${b.pickupTime ? ` at ${b.pickupTime}` : ""}`],
      ["Flight", b.flightNumber ?? null],
      ["Vehicle", b.vehicleName ?? null],
      ["Bags", b.luggage ? b.luggage : null],
      ["Return", b.returnDate ? `${formatDateOnly(b.returnDate)}${b.returnTime ? ` at ${b.returnTime}` : ""}` : "One way"],
    ];
  }
  if (b.productType === "HOTEL") {
    return [
      ["Check-in", formatDateOnly(b.startDate)],
      ["Check-out", b.endDate ? formatDateOnly(b.endDate) : null],
      ["Nights", b.nights === 0 ? "Day use (same day)" : b.nights],
    ];
  }
  return [["Date", formatDateOnly(b.startDate)]];
}

export const PRODUCT_LABEL: Record<PartnerBooking["productType"], string> = { HOTEL: "Hotel", TOUR: "Excursion", TRANSFER: "Route" };
