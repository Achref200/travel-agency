import { describe, expect, it } from "vitest";
import { formatMoney, hotelTotalCents, parseAmountToCents, toCents } from "@/server/money";

describe("toCents", () => {
  it.each([
    [0.1 + 0.2, 30],
    [19.99, 1999],
    [1234.5, 123450],
    [0, 0],
  ])("%d -> %d cents", (amount, cents) => {
    expect(toCents(amount)).toBe(cents);
  });
  it("refuses NaN and Infinity", () => {
    expect(() => toCents(Number.NaN)).toThrow();
    expect(() => toCents(Infinity)).toThrow();
  });
});

describe("parseAmountToCents", () => {
  it.each([
    ["5000", 500000],
    ["1 250,50", 125050],
    ["1250.5", 125050],
    ["0.05", 5],
    ["-12.30", -1230],
    ["-0.50", -50],
  ])("%j -> %d", (input, cents) => {
    expect(parseAmountToCents(input)).toBe(cents);
  });
  it.each(["", "abc", "12.345", "1,250.50", "1e5", "--5"])("rejects %j", (input) => {
    expect(parseAmountToCents(input)).toBeNull();
  });
});

describe("formatMoney", () => {
  it("formats cents with two decimals", () => {
    expect(formatMoney(500000, "EUR", "en-GB")).toBe("€5,000.00");
    expect(formatMoney(-1230, "EUR", "en-GB")).toBe("-€12.30");
  });
});

describe("hotelTotalCents", () => {
  it("multiplies rate, nights and rooms", () => {
    expect(hotelTotalCents(4300, 7, 1)).toBe(30100);
    expect(hotelTotalCents(4300, 2, 3)).toBe(25800);
  });
  it("bills a same-day stay (0 nights) as one night", () => {
    expect(hotelTotalCents(4300, 0, 1)).toBe(4300);
    expect(hotelTotalCents(4300, 0, 2)).toBe(8600);
  });
});
