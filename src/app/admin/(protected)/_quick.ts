import "server-only";
import type { PartnerBooking } from "@prisma/client";
import { formatDateOnly } from "@/server/availability";
import { getBalances } from "@/server/ledger";
import { formatMoney, toCurrency } from "@/server/money";
import type { QuickReservation } from "@/components/admin/ReservationQuickView";

const ROOMS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };

export function ago(date: Date): string {
  const minutes = Math.max(1, Math.round((Date.now() - date.getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** Serializable summaries for the reservation side sheet (balances in two queries, not one per row). */
export async function toQuickReservations(
  rows: (PartnerBooking & { partner: { companyName: string; code: string } })[],
): Promise<Map<string, QuickReservation>> {
  const balances = await getBalances([...new Set(rows.map((r) => r.partnerId))]);
  return new Map(
    rows.map((b) => [
      b.reference,
      {
        reference: b.reference,
        status: b.status,
        productName: b.productName.trim(),
        partner: `${b.partner.companyName} (${b.partner.code})`,
        dates: b.endDate ? `${formatDateOnly(b.startDate)} → ${formatDateOnly(b.endDate)} · ${b.nights === 0 ? "day use" : `${b.nights} night${b.nights === 1 ? "" : "s"}`}` : formatDateOnly(b.startDate),
        room: b.roomType ? `${ROOMS[b.roomType] ?? b.roomType} × ${b.rooms}` : null,
        guests: `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`,
        leadGuest: b.leadGuestName,
        guestPhone: b.leadGuestPhone,
        notes: b.notes,
        quoted: formatMoney(b.finalCents ?? b.quotedCents, b.currency),
        quotedPlain: ((b.finalCents ?? b.quotedCents) / 100).toFixed(2),
        available: formatMoney(balances.get(b.partnerId)?.[toCurrency(b.currency)].availableCents ?? 0, b.currency),
        requestedAgo: ago(b.createdAt),
      },
    ]),
  );
}
