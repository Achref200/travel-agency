import { beforeAll, describe, expect, it } from "vitest";
import { approveBooking, quote, requestBooking } from "@/server/bookings";
import { getBalance } from "@/server/ledger";
import { addBlackout } from "@/server/settings";
import { voucherPdfForBooking } from "@/server/vouchers/vouchers";
import { clearBlackouts, inDays, makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

let admin: Actor;

const transfer = (overrides: Record<string, unknown> = {}) => ({
  productType: "TRANSFER" as const,
  productSlug: "route-ist-taksim",
  vehicle: "test-sedan",
  startDate: inDays(5),
  pickupTime: "14:30",
  flightNumber: "tk 1234",
  luggage: 2,
  adults: 2,
  children: 0,
  leadGuestName: "Nadia Haddad",
  ...overrides,
});

beforeAll(async () => {
  await resetOperationalData();
  await clearBlackouts();
  admin = await makeAdmin();
});

describe("transfers", () => {
  it("prices one way per vehicle and doubles for a return", async () => {
    expect((await quote(transfer())).totalCents).toBe(4_500);
    const back = await quote(transfer({ returnDate: inDays(9), returnTime: "09:00" }));
    expect(back.totalCents).toBe(9_000);
    expect(back.productName).toBe("Istanbul Airport (IST) → Taksim");
  });

  it("refuses a vehicle that cannot seat the group or take the luggage", async () => {
    await expect(quote(transfer({ adults: 4 }))).rejects.toMatchObject({ code: "capacity" });
    await expect(quote(transfer({ luggage: 5 }))).rejects.toMatchObject({ code: "capacity" });
    expect((await quote(transfer({ adults: 4, vehicle: "test-van" }))).totalCents).toBe(4_500);
  });

  it("validates the pick-up time and the return", async () => {
    await expect(quote(transfer({ pickupTime: "25:00" }))).rejects.toThrow();
    await expect(quote(transfer({ returnDate: inDays(3), returnTime: "09:00" }))).rejects.toMatchObject({ code: "invalid_range" });
    await expect(quote(transfer({ returnDate: inDays(9) }))).rejects.toMatchObject({ code: "invalid_date" });
  });

  it("applies closed periods to the return day too", async () => {
    await addBlackout(admin, { label: "Holiday", startDate: inDays(9), endDate: inDays(9), recurring: false });
    await expect(quote(transfer({ returnDate: inDays(9), returnTime: "09:00" }))).rejects.toMatchObject({ code: "blackout" });
    await clearBlackouts();
  });

  it("books, confirms and issues a transfer voucher with the pick-up details", async () => {
    const p = await makePartner("Transfer", 50_000, admin);
    const b = await requestBooking(p, transfer({ returnDate: inDays(9), returnTime: "09:00" }));
    expect(b).toMatchObject({ productType: "TRANSFER", pickupTime: "14:30", flightNumber: "TK 1234", vehicleName: "Sedan", returnTime: "09:00", quotedCents: 9_000 });
    expect((await getBalance(p.partnerId!, "TND")).heldCents).toBe(9_000);

    await approveBooking(admin, b.reference);
    expect((await getBalance(p.partnerId!, "TND")).balanceCents).toBe(41_000);
    const { pdf } = await voucherPdfForBooking(p, b.reference);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: p.email, template: "booking.approved" } });
    expect(mail.previewHtml).toContain("14:30");
    expect(mail.previewHtml).toContain("TK 1234");
  });
});
