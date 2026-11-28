import { afterEach, describe, expect, it, vi } from "vitest";

/* Pre-prod (any host but marwentravel.com) must never be indexed. */
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const load = async (url: string) => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", url);
  vi.resetModules();
  const robots = (await import("@/app/robots")).default();
  const config = (await import("../../next.config.mjs")).default;
  const headers = await config.headers!();
  return { robots, headers };
};

describe("indexing by environment", () => {
  it("shuts out crawlers on pre-prod", async () => {
    const { robots, headers } = await load("https://staging.marwentravel.com");
    expect(robots.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(robots.sitemap).toBeUndefined();
    expect(headers[0]).toEqual({ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] });
  });

  it("keeps the live site indexable", async () => {
    const { robots, headers } = await load("https://marwentravel.com");
    expect(robots.sitemap).toBe("https://marwentravel.com/sitemap.xml");
    expect(headers.some((h) => h.source === "/:path*")).toBe(false);
  });
});
