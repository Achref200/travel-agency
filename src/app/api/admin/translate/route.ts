import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getBackOffice } from "@/server/auth/session";
import { TRANSLATE_MESSAGES, TranslateError, translateText, type Fetcher } from "@/server/translate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOCALES = ["en", "fr", "tr", "ar"];

/**
 * Identify the site to MyMemory so it gets its own daily allowance instead of
 * the shared one of Hostinger's IP. `MYMEMORY_EMAIL` overrides the business
 * inbox from the site config.
 */
const contactEmail = () => process.env.MYMEMORY_EMAIL || siteConfig.contact.email || null;

const fetcher: Fetcher = (url) =>
  fetch(url, {
    headers: { "User-Agent": "marwen-travel-admin" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

export async function POST(req: Request) {
  const session = await getBackOffice();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: { text?: string; from?: string; to?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const text = (body.text ?? "").toString();
  const from = (body.from ?? "en").toString();
  const targets = Array.isArray(body.to) ? body.to.map(String).filter((t) => LOCALES.includes(t) && t !== from) : [];

  if (!text.trim()) {
    return NextResponse.json({ ok: false, error: "missing_input", message: "Fill the source language first." }, { status: 400 });
  }
  if (!LOCALES.includes(from) || targets.length === 0) {
    return NextResponse.json({ ok: false, error: "unsupported_language", message: "Only English, French, Turkish and Arabic can be translated." }, { status: 400 });
  }
  if (text.length > 5_000) {
    return NextResponse.json({ ok: false, error: "too_long", message: "This text is too long to translate at once (5,000 characters max)." }, { status: 400 });
  }

  // Languages one after another: a burst of parallel calls is what trips the
  // service's rate limit. A field is a few seconds at most.
  const translations: Record<string, string> = {};
  try {
    for (const to of targets) translations[to] = await translateText(text, from, to, contactEmail(), fetcher);
    return NextResponse.json({ ok: true, translations });
  } catch (error) {
    const reason = error instanceof TranslateError ? error.reason : "network";
    console.error("translate_failed", reason, error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: reason, message: TRANSLATE_MESSAGES[reason] }, { status: 502 });
  }
}
