import { describe, expect, it } from "vitest";
import { chunk, MAX_CHUNK, myMemoryUrl, readMyMemory, TranslateError, translateText, type Fetcher } from "@/server/translate";

const ok = (translatedText: string) => ({ responseStatus: 200, responseData: { translatedText }, quotaFinished: false });
const reason = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof TranslateError ? e.reason : "other";
  }
  return "none";
};

describe("MyMemory request", () => {
  it("identifies the site by email so it does not share the hosting IP's allowance", () => {
    const url = new URL(myMemoryUrl("hello world", "en", "fr", "contact@example.com"));
    expect(url.searchParams.get("q")).toBe("hello world");
    expect(url.searchParams.get("langpair")).toBe("en|fr");
    expect(url.searchParams.get("de")).toBe("contact@example.com");
    expect(new URL(myMemoryUrl("x", "en", "fr", null)).searchParams.has("de")).toBe(false);
  });

  it("splits long text below the service's size limit", () => {
    const parts = chunk(`${"word ".repeat(300)}end.`);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(MAX_CHUNK + 1);
    expect(parts.join("")).toBe(`${"word ".repeat(300)}end.`);
  });
});

describe("MyMemory answers", () => {
  it("returns the translation", () => {
    expect(readMyMemory(200, ok("Bonjour le monde"))).toBe("Bonjour le monde");
  });

  it("recognises a used-up allowance even when HTTP says 200", () => {
    expect(reason(() => readMyMemory(200, { responseStatus: 200, quotaFinished: true, responseData: { translatedText: "x" } }))).toBe("quota");
    expect(reason(() => readMyMemory(200, ok("MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY")))).toBe("quota");
  });

  it("tells a rate limit apart from a refusal", () => {
    expect(reason(() => readMyMemory(429, null))).toBe("rate_limited");
    expect(reason(() => readMyMemory(200, { responseStatus: 429 }))).toBe("rate_limited");
    expect(reason(() => readMyMemory(403, { responseStatus: 403, responseDetails: "INVALID LANGUAGE PAIR" }))).toBe("rejected");
    expect(reason(() => readMyMemory(200, { responseStatus: "403" }))).toBe("rejected");
  });

  it("never passes an empty answer off as a translation", () => {
    expect(reason(() => readMyMemory(200, ok("  ")))).toBe("empty");
    expect(reason(() => readMyMemory(200, null))).toBe("empty");
  });
});

describe("translating a field", () => {
  it("keeps line breaks, skips blank lines and sends requests one at a time", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const calls: string[] = [];
    const fetcher: Fetcher = async (url) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      calls.push(new URL(url).searchParams.get("q")!);
      await new Promise((r) => setTimeout(r, 2));
      inFlight--;
      const q = new URL(url).searchParams.get("q")!;
      return { status: 200, json: async () => ok(`[fr] ${q}`) };
    };
    const out = await translateText("Breakfast\n\nFree Wi-Fi", "en", "fr", null, fetcher);
    expect(out).toBe("[fr] Breakfast\n\n[fr] Free Wi-Fi");
    expect(calls).toEqual(["Breakfast", "Free Wi-Fi"]);
    expect(maxInFlight).toBe(1);
  });

  it("reports an unreachable service as a network failure", async () => {
    const fetcher: Fetcher = async () => {
      throw new TypeError("fetch failed");
    };
    await expect(translateText("hello", "en", "fr", null, fetcher)).rejects.toMatchObject({ reason: "network" });
  });

  it("reports a used-up allowance with its own reason", async () => {
    const fetcher: Fetcher = async () => ({ status: 200, json: async () => ({ quotaFinished: true, responseStatus: 200, responseData: { translatedText: "" } }) });
    await expect(translateText("hello", "en", "fr", null, fetcher)).rejects.toMatchObject({ reason: "quota" });
  });
});
