"use client";

import { useActionState, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { CircleCheck, Loader2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { cn } from "@/lib/utils";
import { useFormValidity } from "@/components/app/use-form-validity";
import { applyAction, type ApplyResult } from "./actions";

const BUSINESS_TYPES = ["travel_agency", "tour_operator", "hotel", "corporate", "freelance", "other"] as const;
const VOLUMES = ["lt_5k", "5k_20k", "20k_50k", "gt_50k"] as const;

export function ApplyForm() {
  const t = useTranslations("Partners");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const valid = useFormValidity(formRef);
  const [state, action] = useActionState<ApplyResult | null, FormData>(async (prev, form) => {
    try {
      return await applyAction(prev, form);
    } catch (error) {
      unstable_rethrow(error);
      return { ok: false, code: "network" };
    }
  }, null);
  const invalid = new Set(state && !state.ok ? state.fields ?? [] : []);

  if (state?.ok) {
    return (
      <div role="status" className="rounded-md border border-line p-8 text-center">
        <CircleCheck className="mx-auto size-10 text-success" aria-hidden />
        <h3 className="mt-4 text-xl font-semibold">{t("success.title")}</h3>
        <p className="mx-auto mt-2 max-w-md text-body">{t("success.body", { email: state.email })}</p>
      </div>
    );
  }

  const error =
    state && !state.ok
      ? state.code === "email_domain"
        ? t("errors.emailDomain")
        : state.code === "rate_limited"
          ? t("errors.rateLimited")
          : state.code === "network"
            ? t("errors.network")
            : t("errors.generic")
      : null;

  const field = (name: string, label: string, control: ReactNode, opts: { optional?: boolean; hint?: string; wide?: boolean } = {}) => (
    <label className={cn("block", opts.wide && "sm:col-span-2")}>
      <span className="mb-2 block text-sm font-semibold text-ink">
        {label}
        {opts.optional && <span className="ms-1 font-normal text-muted">({t("form.optional")})</span>}
      </span>
      {control}
      {invalid.has(name) ? (
        <span className="mt-1.5 block text-xs text-danger" role="alert">
          {name === "email" && state && !state.ok && state.code === "email_domain" ? t("errors.emailDomain") : t("errors.field")}
        </span>
      ) : opts.hint ? (
        <span className="mt-1.5 block text-xs text-muted">{opts.hint}</span>
      ) : null}
    </label>
  );
  const aria = (name: string) => (invalid.has(name) ? { "aria-invalid": true as const } : {});

  return (
    <form ref={formRef} action={action} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: invisible to people, filled by bots. */}
      <input type="text" name="company_site" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      {error && (
        <p role="alert" className="rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {field("fullName", t("form.fullName"), <input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className="input" {...aria("fullName")} />)}
        {field("companyName", t("form.companyName"), <input name="companyName" required minLength={2} maxLength={160} autoComplete="organization" className="input" {...aria("companyName")} />)}
        {field("email", t("form.email"), <input name="email" type="email" required maxLength={160} autoComplete="email" className="input" {...aria("email")} />, { hint: t("form.emailHint") })}
        {field("phone", t("form.phone"), <input name="phone" type="tel" required maxLength={40} autoComplete="tel" placeholder="+216 …" className="input" {...aria("phone")} />)}
        {field("country", t("form.country"), <input name="country" required minLength={2} maxLength={80} autoComplete="country-name" className="input" {...aria("country")} />)}
        {field("city", t("form.city"), <input name="city" required minLength={2} maxLength={80} autoComplete="address-level2" className="input" {...aria("city")} />)}
        {field(
          "businessType",
          t("form.businessType"),
          <select name="businessType" required defaultValue="travel_agency" className="input" {...aria("businessType")}>
            {BUSINESS_TYPES.map((b) => (
              <option key={b} value={b}>
                {t(`form.businessTypes.${b}`)}
              </option>
            ))}
          </select>,
        )}
        {field(
          "monthlyVolume",
          t("form.monthlyVolume"),
          <select name="monthlyVolume" defaultValue="" className="input">
            <option value="">—</option>
            {VOLUMES.map((v) => (
              <option key={v} value={v}>
                {t(`form.volumes.${v}`)}
              </option>
            ))}
          </select>,
          { optional: true },
        )}
        {field("website", t("form.website"), <input name="website" type="url" maxLength={200} placeholder="https://" className="input" {...aria("website")} />, { optional: true })}
        {field("registrationNumber", t("form.registrationNumber"), <input name="registrationNumber" maxLength={80} className="input" />, { optional: true })}
        {field("message", t("form.message"), <textarea name="message" rows={4} maxLength={2000} className="input" />, { optional: true, wide: true })}
      </div>

      <label className="flex items-start gap-3 text-sm text-body">
        <input type="checkbox" name="acceptTerms" required className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand)]" />
        <span className={cn(invalid.has("acceptTerms") && "text-danger")}>{t("form.terms")}</span>
      </label>

      <SubmitButton label={t("form.submit")} pending={t("form.submitting")} disabled={!valid} />
    </form>
  );
}

function SubmitButton({ label, pending, disabled }: { label: string; pending: string; disabled: boolean }) {
  const status = useFormStatus();
  return (
    <button
      type="submit"
      disabled={status.pending || disabled}
      aria-busy={status.pending}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand px-6 text-base font-medium text-white hover:bg-brand-hover disabled:pointer-events-none disabled:opacity-40 sm:w-auto"
    >
      {status.pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {status.pending ? pending : label}
    </button>
  );
}
