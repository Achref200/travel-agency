/**
 * Admin auto-translation through MyMemory (https://mymemory.translated.net).
 *
 * Why it failed on Hostinger: anonymous MyMemory use is limited per IP
 * address, and a shared hosting IP is used by many sites, so the free daily
 * allowance can be gone before Marwen sends anything. Identifying ourselves
 * with an email (`de=`) gives the site its own, larger allowance. Every
 * failure now carries a reason the admin can act on instead of a bare
 * "translation failed".
 */

const ENDPOINT = "https://api.mymemory.translated.net/get";
// MyMemory rejects requests longer than 500 bytes; keep a safe margin.
export const MAX_CHUNK = 450;

export type TranslateFailure = "quota" | "rate_limited" | "rejected" | "network" | "empty";

export class TranslateError extends Error {
  constructor(
    readonly reason: TranslateFailure,
    detail: string,
  ) {
    super(detail);
  }
}

/** What the admin sees for each failure. */
export const TRANSLATE_MESSAGES: Record<TranslateFailure, string> = {
  quota: "The free translation allowance is used up for today. Type the translations by hand, or try again tomorrow.",
  rate_limited: "The translation service is busy. Wait a few seconds and try again.",
  rejected: "The translation service refused this text. Try a shorter text or type it by hand.",
  network: "The server could not reach the translation service. Try again in a moment.",
  empty: "The translation service returned nothing for this text.",
};

/** Split long text into <= MAX_CHUNK pieces at sentence or word boundaries. */
export function chunk(text: string): string[] {
  if (text.length <= MAX_CHUNK) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > MAX_CHUNK) {
    let cut = rest.lastIndexOf(". ", MAX_CHUNK);
    if (cut < 0) cut = rest.lastIndexOf(" ", MAX_CHUNK);
    if (cut < 0) cut = MAX_CHUNK;
    parts.push(rest.slice(0, cut + 1));
    rest = rest.slice(cut + 1);
  }
  if (rest) parts.push(rest);
  return parts;
}

export function myMemoryUrl(text: string, from: string, to: string, email?: string | null): string {
  const q = new URLSearchParams({ q: text, langpair: `${from}|${to}` });
  if (email) q.set("de", email);
  return `${ENDPOINT}?${q.toString()}`;
}

type MyMemoryBody = {
  responseStatus?: number | string;
  responseDetails?: string;
  quotaFinished?: boolean;
  responseData?: { translatedText?: string };
};

/**
 * Pure: turn a MyMemory HTTP status + body into the translation or a typed
 * failure. MyMemory sometimes answers HTTP 200 with an error inside the body
 * (and puts its quota warning in `translatedText`), so the body is checked too.
 */
export function readMyMemory(httpStatus: number, body: MyMemoryBody | null): string {
  const status = Number(body?.responseStatus ?? httpStatus);
  const text = body?.responseData?.translatedText;
  const details = `${httpStatus}/${body?.responseStatus ?? "-"} ${body?.responseDetails ?? ""}`.trim();
  if (body?.quotaFinished || /MYMEMORY WARNING|USED ALL AVAILABLE FREE TRANSLATIONS/i.test(`${text ?? ""} ${body?.responseDetails ?? ""}`)) {
    throw new TranslateError("quota", details);
  }
  if (httpStatus === 429 || status === 429) throw new TranslateError("rate_limited", details);
  if (httpStatus < 200 || httpStatus >= 300 || status !== 200) throw new TranslateError("rejected", details);
  if (typeof text !== "string" || !text.trim()) throw new TranslateError("empty", details);
  return text;
}

export type Fetcher = (url: string) => Promise<{ status: number; json: () => Promise<unknown> }>;

export async function translateChunk(text: string, from: string, to: string, email: string | null, fetcher: Fetcher): Promise<string> {
  let res: Awaited<ReturnType<Fetcher>>;
  try {
    res = await fetcher(myMemoryUrl(text, from, to, email));
  } catch (error) {
    throw new TranslateError("network", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
  const body = (await res.json().catch(() => null)) as MyMemoryBody | null;
  return readMyMemory(res.status, body);
}

/**
 * Translate a whole field, keeping its line breaks (list fields are one item
 * per line). Lines and chunks go one after another, never in a burst, so a
 * long description does not trip the service's rate limit.
 */
export async function translateText(text: string, from: string, to: string, email: string | null, fetcher: Fetcher): Promise<string> {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) {
      out.push(line);
      continue;
    }
    const done: string[] = [];
    for (const piece of chunk(trimmed)) done.push(await translateChunk(piece, from, to, email, fetcher));
    out.push(done.join(" "));
  }
  return out.join("\n");
}
