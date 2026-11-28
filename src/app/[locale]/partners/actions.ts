"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import { applicationSchema, submitApplication, verifyApplicationEmail } from "@/server/partners/applications";

export type ApplyResult =
  | { ok: true; email: string }
  | { ok: false; code: "invalid" | "email_domain" | "rate_limited" | "server" | "network"; fields?: string[] };

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Public "become a partner" form. Error codes are translated by the form. */
export async function applyAction(_: ApplyResult | null, form: FormData): Promise<ApplyResult> {
  const ip = await clientIp();
  if (!rateLimit(`apply:${ip}`, 5, 60 * 60_000).ok) return { ok: false, code: "rate_limited" };

  const parsed = applicationSchema.safeParse({
    fullName: str(form, "fullName"),
    companyName: str(form, "companyName"),
    email: str(form, "email"),
    phone: str(form, "phone"),
    country: str(form, "country"),
    city: str(form, "city"),
    businessType: str(form, "businessType"),
    website: str(form, "website"),
    registrationNumber: str(form, "registrationNumber"),
    monthlyVolume: str(form, "monthlyVolume"),
    message: str(form, "message"),
    acceptTerms: form.get("acceptTerms") === "on",
    locale: str(form, "locale"),
    company_site: str(form, "company_site"),
  });
  if (!parsed.success) {
    return { ok: false, code: "invalid", fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] };
  }

  try {
    const result = await submitApplication(parsed.data, ip === "unknown" ? null : ip);
    if (!result.ok) return { ok: false, code: result.field === "email" ? "email_domain" : "invalid", fields: result.field ? [result.field] : [] };
    return { ok: true, email: parsed.data.email };
  } catch (error) {
    console.error("[apply_failed]", error);
    return { ok: false, code: "server" };
  }
}

/**
 * Confirmation happens on a button press, not on opening the link: mail
 * security scanners open every link in a message, and a GET that confirms
 * would let a scanner "prove" an address nobody controls.
 */
export async function confirmEmailAction(form: FormData): Promise<void> {
  const locale = str(form, "locale") || "en";
  const ip = await clientIp();
  if (!rateLimit(`verify:${ip}`, 20, 15 * 60_000).ok) redirect(`/${locale}/partners/verify?result=invalid`);
  const result = await verifyApplicationEmail(str(form, "token"));
  redirect(`/${locale}/partners/verify?result=${result}`);
}
