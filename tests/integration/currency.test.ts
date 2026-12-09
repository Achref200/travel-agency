import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { approveBooking, cancelBooking, quote, requestBooking } from "@/server/bookings";
import { getBalance, getStatement, getWallets, recordManualEntry } from "@/server/ledger";
import { setWindowDays } from "@/server/settings";
import { clearBlackouts, ensureCatalogFixtures, hotelRequest, inDays, makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

/**
 * Two wallets per partner: a TND product is paid only from TND, a EUR product
 * only from EUR. Nothing is converted, so the two balances never mix.
 */
let admin: Actor;

const cruise = (people = 2) => ({ productType: "TOUR" as const, productSlug: "bosphorus-dinner-cruise", startDate: inDays(6), adults: people, leadGuestName: "Ali Ben Ali" });

beforeAll(async () => {
  await resetOperationalData();
  await clearBlackouts();
  admin = await makeAdmin("currency-ops@marwen.test");
  await setWindowDays(admin, 90);
  // The dinner cruise is priced in EUR for these tests; the hotel stays TND.
  await prisma.tour.update({ where: { slug: "bosphorus-dinner-cruise" }, data: { currency: "EUR" } });
});

afterAll(async () => {
  await ensureCatalogFixtures();
});

describe("product currency", () => {
  it("existing and new products are priced in TND unless set otherwise", async () => {
    const hotel = await quote(hotelRequest());
    expect(hotel.currency).toBe("TND");
    const eur = await quote(cruise());
    expect(eur).toMatchObject({ currency: "EUR", totalCents: 10_000 }); // €50 × 2
  });

  it("deposits go to the TND wallet by default, or to the one chosen", async () => {
    const p = await makePartner("Default Wallet", 100_000, admin);
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", currency: "EUR", amountCents: 30_000, description: "EUR transfer" });
    const w = await getWallets(p.partnerId!);
    expect(w.TND).toMatchObject({ balanceCents: 100_000, availableCents: 100_000 });
    expect(w.EUR).toMatchObject({ balanceCents: 30_000, availableCents: 30_000 });
  });
});

describe("two wallets never mix", () => {
  it("refuses a TND stay when only EUR money is available", async () => {
    const p = await makePartner("Euro Only", 0, admin);
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", currency: "EUR", amountCents: 500_000, description: "EUR transfer" });
    const error = await requestBooking(p, hotelRequest()).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "insufficient_balance" });
    expect(String((error as Error).message)).toContain("TND");
    expect(await prisma.partnerBooking.count({ where: { partnerId: p.partnerId! } })).toBe(0);
  });

  it("refuses a EUR experience when only TND money is available", async () => {
    const p = await makePartner("Dollar Only", 500_000, admin);
    await expect(requestBooking(p, cruise())).rejects.toMatchObject({ code: "insufficient_balance" });
  });

  it("holds, charges and refunds a EUR booking in EUR only, leaving TND untouched", async () => {
    const p = await makePartner("Two Wallets", 200_000, admin); // $2,000
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", currency: "EUR", amountCents: 50_000, description: "EUR transfer" }); // €500

    const booking = await requestBooking(p, cruise(4)); // €200
    expect(booking).toMatchObject({ currency: "EUR", quotedCents: 20_000 });
    expect(await getBalance(p.partnerId!, "EUR")).toMatchObject({ heldCents: 20_000, availableCents: 30_000 });
    expect(await getBalance(p.partnerId!, "TND")).toMatchObject({ heldCents: 0, availableCents: 200_000 });

    await approveBooking(admin, booking.reference);
    expect(await getBalance(p.partnerId!, "EUR")).toMatchObject({ balanceCents: 30_000, spentCents: 20_000 });
    expect(await getBalance(p.partnerId!, "TND")).toMatchObject({ balanceCents: 200_000, spentCents: 0 });

    const charge = await prisma.ledgerEntry.findFirstOrThrow({ where: { partnerId: p.partnerId!, type: "BOOKING_CHARGE" } });
    expect(charge.currency).toBe("EUR");

    const { refundedCents, currency } = await cancelBooking(admin, booking.reference, "Guest cancelled");
    expect({ refundedCents, currency }).toEqual({ refundedCents: 20_000, currency: "EUR" });
    expect(await getBalance(p.partnerId!, "EUR")).toMatchObject({ balanceCents: 50_000 });
    expect(await getBalance(p.partnerId!, "TND")).toMatchObject({ balanceCents: 200_000 });
  });

  it("keeps a separate running balance per currency on the statement", async () => {
    const p = await makePartner("Statement", 100_000, admin); // $1,000
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", currency: "EUR", amountCents: 40_000, description: "EUR transfer" }); // €400
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", currency: "TND", amountCents: 5_000, description: "Top-up" }); // 50 TND

    const rows = await getStatement(p.partnerId!); // newest first
    expect(rows.map((r) => [r.currency, r.runningCents])).toEqual([
      ["TND", 105_000],
      ["EUR", 40_000],
      ["TND", 100_000],
    ]);
    expect((await getStatement(p.partnerId!, { currency: "EUR" })).map((r) => r.runningCents)).toEqual([40_000]);
  });

  it("limits a withdrawal to the wallet it comes from", async () => {
    const p = await makePartner("Withdraw", 100_000, admin); // $1,000, €0
    await expect(
      recordManualEntry(admin, p.partnerId!, { type: "WITHDRAWAL", currency: "EUR", amountCents: 10_000, description: "Refund to partner" }),
    ).rejects.toMatchObject({ code: "insufficient_balance" });
    await recordManualEntry(admin, p.partnerId!, { type: "WITHDRAWAL", currency: "TND", amountCents: 10_000, description: "Refund to partner" });
    expect(await getBalance(p.partnerId!, "TND")).toMatchObject({ balanceCents: 90_000 });
  });
});
