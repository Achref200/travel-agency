"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleCheck, Loader2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { cn } from "@/lib/utils";
import { useFormValidity } from "@/components/app/use-form-validity";
import { submitKeepingValues } from "@/components/app/forms";
import { applyAction, type ApplyResult } from "./actions";

const BUSINESS_TYPES = ["travel_agency", "tour_operator", "hotel", "corporate", "freelance", "other"] as const;
const VOLUMES = ["lt_5k", "5k_20k", "20k_50k", "gt_50k"] as const;

/**
 * Wrapper so "Use a different email" can start a fresh form (a new key gives
 * a new action state) without reloading the page.
 */
export function ApplyForm() {
  const [round, setRound] = useState(0);
  return <ApplyFormRound key={round} onAgain={() => setRound((r) => r + 1)} />;
}

function ApplyFormRound({ onAgain }: { onAgain: () => void }) {
  const t = useTranslations("Partners");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const valid = useFormValidity(formRef);
  const [state, action, submitting] = useActionState<ApplyResult | null, FormData>(async (prev, form) => {
    try {
      return await applyAction(prev, form);
    } catch (error) {
      unstable_rethrow(error);
      return { ok: false, code: "network" };
    }
  }, null);
  const invalid = new Set(state && !state.ok ? state.fields ?? [] : []);

  if (state?.ok) {
    const steps = (["confirm", "review", "access"] as const).map((k) => ({ title: t(`success.steps.${k}.title`), body: t(`success.steps.${k}.body`) }));
    return (
      <div role="status" aria-live="polite" tabIndex={-1} className="outline-none">
        <div className="flex items-start gap-4">
          <CircleCheck className="mt-0.5 size-9 shrink-0 text-success" aria-hidden />
          <div>
            <h3 className="text-2xl font-bold text-ink">{t("success.title")}</h3>
            <p className="mt-1 text-base text-body">
              {t.rich("success.lead", { email: state.email, b: (c) => <strong className="text-ink">{c}</strong> })}
            </p>
          </div>
        </div>
        <ol className="mt-8 space-y-5">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold", i === 0 ? "bg-brand text-white" : "bg-strong text-muted")}>{i + 1}</span>
              <div className="pt-1">
                <p className={cn("font-semibold", i === 0 ? "text-ink" : "text-muted")}>
                  {step.title}
                  {i === 0 && <span className="ms-2 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold-deep">{t("success.now")}</span>}
                </p>
                <p className="mt-0.5 text-sm text-body">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8 rounded-sm bg-soft px-4 py-3 text-sm text-body">{t("success.noEmail")}</p>
        <button type="button" onClick={onAgain} className="mt-4 text-sm font-medium text-ink underline underline-offset-4">
          {t("success.again")}
        </button>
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
    <form ref={formRef} action={action} onSubmit={(e) => submitKeepingValues(e, action)} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: invisible to people, filled by bots. */}
      <input type="text" name="company_site" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <div>
        <h2 className="text-[1.5rem] font-bold leading-tight">{t("form.title")}</h2>
        <p className="mt-1.5 text-sm text-muted">
          {t("form.intro")} {t("form.requiredNote")}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Required: the email gets its own row (with its hint) so every pair of inputs lines up. */}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("fullName", t("form.fullName"), <input name="fullName" required minLength={2} maxLength={120} autoComplete="name" className="input" {...aria("fullName")} />)}
        {field("companyName", t("form.companyName"), <input name="companyName" required minLength={2} maxLength={160} autoComplete="organization" className="input" {...aria("companyName")} />)}
        {field("email", t("form.email"), <input name="email" type="email" required maxLength={160} autoComplete="email" className="input" {...aria("email")} />, { hint: t("form.emailHint"), wide: true })}
        {field("phone", t("form.phone"), <input name="phone" type="tel" required maxLength={40} autoComplete="tel" placeholder="+216 …" className="input" {...aria("phone")} />)}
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
        {field("country", t("form.country"), <input name="country" required minLength={2} maxLength={80} autoComplete="country-name" className="input" {...aria("country")} />)}
        {field("city", t("form.city"), <input name="city" required minLength={2} maxLength={80} autoComplete="address-level2" className="input" {...aria("city")} />)}
      </div>

      {/* Optional details, grouped and labelled once instead of "(optional)" on every field. */}
      <fieldset className="rounded-sm border border-line-soft p-5">
        <legend className="px-1 text-sm font-semibold text-ink">{t("form.optionalTitle")}</legend>
        <p className="-mt-1 mb-4 text-xs text-muted">{t("form.optionalHint")}</p>
        <div className="grid gap-5 sm:grid-cols-2">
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
          )}
          {field("registrationNumber", t("form.registrationNumber"), <input name="registrationNumber" maxLength={80} className="input" />)}
          {field("website", t("form.website"), <input name="website" type="url" maxLength={200} placeholder="https://" className="input" {...aria("website")} />, { wide: true })}
          {field("message", t("form.message"), <textarea name="message" rows={3} maxLength={2000} className="input" />, { wide: true })}
        </div>
      </fieldset>

      <label className="flex items-start gap-3 text-sm text-body">
        <input type="checkbox" name="acceptTerms" required className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand)]" />
        <span className={cn(invalid.has("acceptTerms") && "text-danger")}>{t("form.terms")}</span>
      </label>

      <SubmitButton label={t("form.submit")} pending={t("form.submitting")} busy={submitting} disabled={!valid} />
    </form>
  );
}

function SubmitButton({ label, pending, busy, disabled }: { label: string; pending: string; busy: boolean; disabled: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand px-6 text-base font-medium text-white hover:bg-brand-hover disabled:pointer-events-none disabled:opacity-40 sm:w-auto"
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {busy ? pending : label}
    </button>
  );
}
