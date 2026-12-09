import { describe, expect, it } from "vitest";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney, isCurrency, toCurrency } from "@/server/money";
import { availableByCurrency, buildBalance, visibleWallets, type Wallets } from "@/server/wallets";
import { offerCurrencies, resources } from "@/lib/admin/resources";

const wallets = (tnd: Parameters<typeof buildBalance>[1], eur: Parameters<typeof buildBalance>[1], eurHeld = 0): Wallets => ({
  TND: buildBalance("TND", tnd, 0),
  EUR: buildBalance("EUR", eur, eurHeld, eurHeld ? 1 : 0),
  USD: buildBalance("USD", [], 0),
});

describe("currencies", () => {
  it("knows TND, EUR and USD, the Tunisian dinar by default", () => {
    expect(CURRENCIES).toEqual(["TND", "EUR", "USD"]);
    expect(DEFAULT_CURRENCY).toBe("TND");
  });

  it("accepts only known codes and falls back to TND for anything else", () => {
    expect(isCurrency("EUR")).toBe(true);
    expect(isCurrency("tnd")).toBe(false);
    expect(isCurrency("GBP")).toBe(false);
    expect(toCurrency("USD")).toBe("USD");
    expect(toCurrency("GBP")).toBe("TND");
    expect(toCurrency(null)).toBe("TND");
  });

  it("formats each amount in its own currency, with 2 decimals", () => {
    expect(formatMoney(12_000, "USD")).toBe("US$120.00");
    expect(formatMoney(12_000, "EUR")).toBe("€120.00");
    expect(formatMoney(125_050)).toBe("TND 1,250.50");
  });
});

describe("wallets", () => {
  it("fold ledger totals and holds into balance − held = available", () => {
    const w = buildBalance(
      "USD",
      [
        { type: "DEPOSIT", cents: 500_000, count: 1 },
        { type: "BOOKING_CHARGE", cents: -50_000, count: 1 },
        { type: "REFUND", cents: 10_000, count: 1 },
      ],
      39_000,
      1,
    );
    expect(w).toMatchObject({ currency: "USD", balanceCents: 460_000, heldCents: 39_000, availableCents: 421_000, depositedCents: 500_000, spentCents: 40_000, used: true });
  });

  it("never lets money in one currency count towards another", () => {
    const w = wallets([], [{ type: "DEPOSIT", cents: 500_000, count: 1 }]);
    expect(w.TND.availableCents).toBe(0);
    expect(w.EUR.availableCents).toBe(500_000);
  });

  it("always show the TND wallet, and others only while they hold or reserve money", () => {
    expect(visibleWallets(wallets([], [])).map((w) => w.currency)).toEqual(["TND"]);
    expect(visibleWallets(wallets([], [{ type: "DEPOSIT", cents: 100, count: 1 }])).map((w) => w.currency)).toEqual(["TND", "EUR"]);
    // A pending EUR request alone makes the EUR wallet visible.
    expect(visibleWallets(wallets([], [], 5_000)).map((w) => w.currency)).toEqual(["TND", "EUR"]);
    // A wallet emptied (e.g. converted to TND) is hidden; its history stays on the statement.
    expect(visibleWallets(wallets([], [{ type: "DEPOSIT", cents: 0, count: 2 }])).map((w) => w.currency)).toEqual(["TND"]);
  });

  it("give the booking form the available amount of every wallet", () => {
    expect(availableByCurrency(wallets([{ type: "DEPOSIT", cents: 25_000, count: 1 }], [{ type: "DEPOSIT", cents: 10_000, count: 1 }]))).toEqual({
      TND: "TND 250.00",
      EUR: "€100.00",
      USD: "US$0.00",
    });
  });
});

describe("admin product forms", () => {
  it("ask for the currency on every priced product, defaulting to TND", () => {
    for (const key of ["hotels", "tours", "routes"]) {
      const field = resources.find((r) => r.key === key)!.fields.find((f) => f.name === "currency");
      expect(field, key).toMatchObject({ type: "select", options: ["TND", "EUR", "USD"] });
      expect(field!.options![0]).toBe("TND");
      // Only offered currencies are shown, plus the one the product already uses.
      const hotels = resources.find((r) => r.key === key)!;
      expect(offerCurrencies(hotels, ["TND"]).fields.find((f) => f.name === "currency")!.options).toEqual(["TND"]);
      expect(offerCurrencies(hotels, ["TND"], "USD").fields.find((f) => f.name === "currency")!.options).toEqual(["TND", "USD"]);
    }
  });
});

describe("an unused wallet", () => {
  it("reports plain zeros (never -0)", () => {
    const w = buildBalance("EUR", [], 0);
    expect(w).toEqual({ currency: "EUR", balanceCents: 0, heldCents: 0, availableCents: 0, depositedCents: 0, spentCents: 0, used: false });
    expect(Object.is(w.spentCents, 0)).toBe(true);
  });
});
