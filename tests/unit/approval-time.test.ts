import { describe, expect, it } from "vitest";
import { approvedSessionEnd, cutoffToday, sessionState } from "@/server/auth/approval-time";

// Tunis is UTC+1 all year: 18:00 Tunis = 17:00 UTC.
const utc = (iso: string) => new Date(`${iso}Z`);

describe("cutoffToday", () => {
  it("is 18:00 Tunis time on the same Tunis day", () => {
    expect(cutoffToday(utc("2026-12-08T06:00:00")).toISOString()).toBe("2026-12-08T17:00:00.000Z");
  });
  it("uses the Tunis calendar day, not the UTC one", () => {
    // 23:30 UTC on the 8th is already 00:30 on the 9th in Tunis.
    expect(cutoffToday(utc("2026-12-08T23:30:00")).toISOString()).toBe("2026-12-09T17:00:00.000Z");
  });
  it("follows a configured hour", () => {
    expect(cutoffToday(utc("2026-12-08T06:00:00"), 20).toISOString()).toBe("2026-12-08T19:00:00.000Z");
  });
});

describe("approvedSessionEnd", () => {
  it("approved at 07:00 Tunis lasts until 18:00", () => {
    expect(approvedSessionEnd(utc("2026-12-08T06:00:00")).toISOString()).toBe("2026-12-08T17:00:00.000Z");
  });
  it("approved after the cutoff lasts one hour", () => {
    expect(approvedSessionEnd(utc("2026-12-08T18:30:00")).toISOString()).toBe("2026-12-08T19:30:00.000Z");
  });
});

describe("sessionState", () => {
  const now = utc("2026-12-08T10:00:00");
  const later = utc("2026-12-08T17:00:00");
  const base = { approvedAt: null, deniedAt: null, revokedAt: null, expiresAt: later };

  it("a partner session waits for approval", () => {
    expect(sessionState(base, true, now)).toBe("pending");
    expect(sessionState({ ...base, approvedAt: now }, true, now)).toBe("active");
  });
  it("back-office sessions need no approval", () => {
    expect(sessionState(base, false, now)).toBe("active");
  });
  it("refused, ended and expired sessions never count", () => {
    expect(sessionState({ ...base, deniedAt: now, revokedAt: now }, true, now)).toBe("denied");
    expect(sessionState({ ...base, approvedAt: now, revokedAt: now }, true, now)).toBe("revoked");
    expect(sessionState({ ...base, approvedAt: now }, true, utc("2026-12-08T17:00:00"))).toBe("expired");
  });
});
