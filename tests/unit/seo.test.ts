import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config.mjs";
import { buildAlternates, localizedPath, pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/config/site";

describe("localizedPath", () => {
  it.each([
    ["en", "/", "/en"],
    ["fr", "/tours", "/fr/tours"],
    ["ar", "hotels/x", "/ar/hotels/x"],
  ])("%s + %s -> %s", (locale, path, expected) => {
    expect(localizedPath(locale, path)).toBe(expected);
  });
});

describe("buildAlternates", () => {
  it("lists every locale plus an English x-default", () => {
    const { languages } = buildAlternates("/faq");
    expect(Object.keys(languages).sort()).toEqual(["ar", "en", "fr", "tr", "x-default"]);
    expect(languages["x-default"]).toBe(`${siteConfig.url}/en/faq`);
  });
});

describe("pageMetadata share images", () => {
  const base = { locale: "en", title: "T", description: "D" };
  const ogUrl = (meta: ReturnType<typeof pageMetadata>) =>
    (meta.openGraph?.images as { url: string }[])[0].url;

  it("falls back to the generated default image (home had none)", () => {
    const meta = pageMetadata(base);
    expect(ogUrl(meta)).toBe(`${siteConfig.url}/opengraph-image`);
    expect(meta.twitter?.images).toEqual([`${siteConfig.url}/opengraph-image`]);
  });

  it("keeps absolute Cloudinary URLs untouched", () => {
    const image = "https://res.cloudinary.com/demo/image/upload/x.jpg";
    expect(ogUrl(pageMetadata({ ...base, image }))).toBe(image);
  });

  it("absolutises same-origin paths", () => {
    expect(ogUrl(pageMetadata({ ...base, image: "/logo.jpg" }))).toBe(`${siteConfig.url}/logo.jpg`);
  });

  it("marks noIndex pages as not indexable", () => {
    expect(pageMetadata({ ...base, noIndex: true }).robots).toEqual({ index: false, follow: false });
  });
});

describe("redirects", () => {
  it("sends www.* to the apex host permanently", async () => {
    const rules = await nextConfig.redirects!();
    const www = rules.find((r) => r.has?.some((h) => h.type === "host"));
    expect(www).toMatchObject({ source: "/:path*", destination: "https://:apex/:path*", permanent: true });
    const host = www!.has![0] as { value: string };
    const match = new RegExp(`^${host.value}$`).exec("www.marwentravel.com");
    expect(match?.groups?.apex).toBe("marwentravel.com");
    expect(new RegExp(`^${host.value}$`).test("marwentravel.com")).toBe(false);
    expect(new RegExp(`^${host.value}$`).test("staging.marwentravel.com")).toBe(false);
  });

  it("never redirects admin or API paths to a locale", async () => {
    const rules = await nextConfig.redirects!();
    expect(rules.some((r) => /^\/(admin|api)/.test(r.source))).toBe(false);
  });
});

describe("retired public pages", () => {
  it.each([
    ["/:locale(en|tr|ar|fr)/booking", "/:locale/partners"],
    ["/:locale(en|tr|ar|fr)/business", "/:locale/partners"],
    ["/booking", "/en/partners"],
    ["/business", "/en/partners"],
  ])("%s → %s permanently", async (source, destination) => {
    const rules = await nextConfig.redirects!();
    expect(rules.find((r) => r.source === source)).toMatchObject({ destination, permanent: true });
  });
});

describe("locale proxy matcher", () => {
  // Next reads `config.matcher` statically, so it must stay a literal in
  // src/proxy.ts; importing that file would pull in next-intl's runtime.
  const source = readFileSync("src/proxy.ts", "utf8");
  const literal = /matcher:\s*"((?:[^"\\]|\\.)*)"/.exec(source)![1];
  const matcher = new RegExp("^" + (JSON.parse('"' + literal + '"') as string) + "$");

  it.each(["/", "/en", "/fr/hotels", "/vehicles", "/en/vehicles", "/fr/partners"])("localizes %s", (path) => {
    expect(matcher.test(path)).toBe(true);
  });

  it("bare /partners skips the proxy (it starts with 'partner') but is redirected by next.config", async () => {
    expect(matcher.test("/partners")).toBe(false);
    const rules = await nextConfig.redirects!();
    expect(rules.find((r) => r.source === "/partners/:path*")).toMatchObject({ destination: "/en/partners/:path*", permanent: true });
  });
  it.each(["/partner", "/partner/login", "/admin", "/admin/vouchers", "/v/MV-AAAA-BBBB", "/api/health", "/logo.jpg"])("leaves %s alone", (path) => {
    expect(matcher.test(path)).toBe(false);
  });
});
