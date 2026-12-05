import { describe, expect, it } from "vitest";
import {
  blackoutFor,
  blockedDays,
  businessToday,
  checkStay,
  parseDateOnly,
  type BlackoutRule,
} from "@/server/availability";

const d = (s: string) => parseDateOnly(s)!;
const NEW_YEAR: BlackoutRule = { label: "New Year peak", startDate: d("2026-12-28"), endDate: d("2027-01-02"), recurring: true };
const ONE_OFF: BlackoutRule = { label: "Congress", startDate: d("2027-03-10"), endDate: d("2027-03-12"), recurring: false };

const base = { today: d("2026-12-01"), windowDays: 90, rules: [NEW_YEAR] };

describe("parseDateOnly", () => {
  it.each(["2026-02-30", "2026-13-01", "26-01-01", "", "2026-1-1", "2026-01-01T00:00"])("rejects %j", (v) => {
    expect(parseDateOnly(v)).toBeNull();
  });
  it("parses a calendar day at UTC midnight", () => {
    expect(parseDateOnly("2026-12-28")?.toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });
});

describe("businessToday", () => {
  it("uses the Istanbul calendar day, not UTC", () => {
    // 22:30 UTC on 31 Dec is already 1 Jan in Istanbul (UTC+3).
    expect(businessToday(new Date("2026-12-31T22:30:00Z")).toISOString().slice(0, 10)).toBe("2027-01-01");
    expect(businessToday(new Date("2026-12-31T20:30:00Z")).toISOString().slice(0, 10)).toBe("2026-12-31");
  });
});

describe("blackoutFor", () => {
  it.each(["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-02", "2030-12-29"])("recurring New Year blocks %s", (day) => {
    expect(blackoutFor(d(day), [NEW_YEAR])?.label).toBe("New Year peak");
  });
  it.each(["2026-12-27", "2027-01-03", "2027-06-15"])("leaves %s open", (day) => {
    expect(blackoutFor(d(day), [NEW_YEAR])).toBeUndefined();
  });
  it("one-off periods do not repeat", () => {
    expect(blackoutFor(d("2027-03-11"), [ONE_OFF])).toBeDefined();
    expect(blackoutFor(d("2028-03-11"), [ONE_OFF])).toBeUndefined();
  });
});

describe("checkStay — hotels", () => {
  it("accepts a stay checking out on 28 Dec (last night is the 27th)", () => {
    expect(checkStay({ ...base, start: d("2026-12-24"), end: d("2026-12-28") })).toEqual({ ok: true, nights: 4 });
  });
  it("accepts a stay checking in on 3 Jan", () => {
    expect(checkStay({ ...base, start: d("2027-01-03"), end: d("2027-01-05") }).ok).toBe(true);
  });
  it("refuses any stay with a night inside the blackout, and names the first blocked night", () => {
    const r = checkStay({ ...base, start: d("2026-12-26"), end: d("2026-12-30") });
    expect(r).toMatchObject({ ok: false, code: "blackout", date: "2026-12-28" });
  });
  it("refuses a stay that only touches 2 Jan", () => {
    expect(checkStay({ ...base, start: d("2027-01-02"), end: d("2027-01-04") })).toMatchObject({ ok: false, code: "blackout" });
  });
  it("refuses past dates", () => {
    expect(checkStay({ ...base, start: d("2026-11-30"), end: d("2026-12-02") })).toMatchObject({ ok: false, code: "past" });
  });
  it("allows check-in today", () => {
    expect(checkStay({ ...base, start: d("2026-12-01"), end: d("2026-12-02") }).ok).toBe(true);
  });
  it("refuses a check-out beyond the window", () => {
    // today + 90 = 2027-03-01
    expect(checkStay({ ...base, start: d("2027-02-27"), end: d("2027-03-01") }).ok).toBe(true);
    expect(checkStay({ ...base, start: d("2027-02-27"), end: d("2027-03-02") })).toMatchObject({ ok: false, code: "too_far" });
  });
  it("refuses check-out before check-in", () => {
    expect(checkStay({ ...base, start: d("2026-12-05"), end: d("2026-12-04") })).toMatchObject({ ok: false, code: "invalid_range" });
  });
  it("accepts a same-day stay (0 nights) when the day itself is open", () => {
    expect(checkStay({ ...base, start: d("2026-12-05"), end: d("2026-12-05") })).toEqual({ ok: true, nights: 0 });
  });
  it("refuses a same-day stay on a closed day or past the window", () => {
    expect(checkStay({ ...base, start: d("2026-12-31"), end: d("2026-12-31") })).toMatchObject({ ok: false, code: "blackout" });
    expect(checkStay({ ...base, start: d("2027-03-02"), end: d("2027-03-02") })).toMatchObject({ ok: false, code: "too_far" });
  });
  it("refuses stays over the night cap", () => {
    expect(checkStay({ ...base, rules: [], start: d("2027-01-05"), end: d("2027-02-05") })).toMatchObject({ ok: false, code: "too_long" });
  });
});

describe("checkStay — single-day products", () => {
  it("blocks a tour on 31 Dec and allows one on 3 Jan", () => {
    expect(checkStay({ ...base, start: d("2026-12-31") })).toMatchObject({ ok: false, code: "blackout" });
    expect(checkStay({ ...base, start: d("2027-01-03") })).toEqual({ ok: true, nights: null });
  });
  it("respects the window for tours", () => {
    expect(checkStay({ ...base, start: d("2027-03-02") })).toMatchObject({ ok: false, code: "too_far" });
  });
});

describe("blockedDays", () => {
  it("lists closed days for the date picker", () => {
    expect(blockedDays(d("2026-12-26"), d("2027-01-04"), [NEW_YEAR])).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });
});
