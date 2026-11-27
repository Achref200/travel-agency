import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientIp, rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("allows up to the limit, then blocks with a retry hint", () => {
    const key = `t:${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3, 10_000).ok).toBe(true);
    const blocked = rateLimit(key, 3, 10_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(10);
  });

  it("opens again once the window has passed", () => {
    const key = `t:${Math.random()}`;
    for (let i = 0; i < 4; i++) rateLimit(key, 3, 10_000);
    vi.advanceTimersByTime(10_001);
    expect(rateLimit(key, 3, 10_000).ok).toBe(true);
  });

  it("counts keys independently", () => {
    const a = `a:${Math.random()}`;
    for (let i = 0; i < 4; i++) rateLimit(a, 3, 10_000);
    expect(rateLimit(`b:${Math.random()}`, 3, 10_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  const req = (headers: Record<string, string>) => new Request("https://x.test", { headers });

  it("takes the first X-Forwarded-For hop", () => {
    expect(clientIp(req({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to X-Real-IP, then 'unknown'", () => {
    expect(clientIp(req({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(req({}))).toBe("unknown");
  });
});
