import { describe, expect, it } from "vitest";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney, isCurrency, toCurrency } from "@/server/money";
import { availableByCurrency, buildBalance, visibleWallets, type Wallets } from "@/server/wallets";
import { resources } from "@/lib/admin/resources";

const wallets = (usd: Parameters<typeof buildBalance>[1], eur: Parameters<typeof buildBalance>[1], eurHeld = 0): Wallets => ({
  USD: buildBalance("USD", usd, 0),
  EUR: buildBalance("EUR", eur, eurHeld, eurHeld ? 1 : 0),
});

describe("currencies", () => {
  it("sells in USD and EUR, USD by default", () => {
    expect(CURRENCIES).toEqual(["USD", "EUR"]);
    expect(DEFAULT_CURRENCY).toBe("USD");
  });

  it("accepts only known codes and falls back to USD for anything else", () => {
    expect(isCurrency("EUR")).toBe(true);
    expect(isCurrency("eur")).toBe(false);
    expect(isCurrency("GBP")).toBe(false);
    expect(toCurrency("EUR")).toBe("EUR");
    expect(toCurrency("GBP")).toBe("USD");
    expect(toCurrency(null)).toBe("USD");
  });

  it("formats each amount in its own currency", () => {
    expect(formatMoney(12_000, "USD")).toBe("US$120.00");
    expect(formatMoney(12_000, "EUR")).toBe("€120.00");
    expect(formatMoney(12_000)).toBe("US$120.00");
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
    expect(w.USD.availableCents).toBe(0);
    expect(w.EUR.availableCents).toBe(500_000);
  });

  it("always show the USD wallet, and EUR only once it has been used", () => {
    expect(visibleWallets(wallets([], [])).map((w) => w.currency)).toEqual(["USD"]);
    expect(visibleWallets(wallets([], [{ type: "DEPOSIT", cents: 100, count: 1 }])).map((w) => w.currency)).toEqual(["USD", "EUR"]);
    // A pending EUR request alone makes the EUR wallet visible.
    expect(visibleWallets(wallets([], [], 5_000)).map((w) => w.currency)).toEqual(["USD", "EUR"]);
    // A deposit fully reversed still leaves history to show.
    expect(visibleWallets(wallets([], [{ type: "DEPOSIT", cents: 0, count: 2 }])).map((w) => w.currency)).toEqual(["USD", "EUR"]);
  });

  it("give the booking form the available amount of every wallet", () => {
    expect(availableByCurrency(wallets([{ type: "DEPOSIT", cents: 25_000, count: 1 }], [{ type: "DEPOSIT", cents: 10_000, count: 1 }]))).toEqual({
      USD: "US$250.00",
      EUR: "€100.00",
    });
  });
});

describe("admin product forms", () => {
  it("ask for the currency on every priced product, defaulting to USD", () => {
    for (const key of ["hotels", "tours", "routes"]) {
      const field = resources.find((r) => r.key === key)!.fields.find((f) => f.name === "currency");
      expect(field, key).toMatchObject({ type: "select", options: ["USD", "EUR"] });
      expect(field!.options![0]).toBe("USD");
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
