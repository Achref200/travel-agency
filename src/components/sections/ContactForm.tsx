"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useFormValidity } from "@/components/app/use-form-validity";
import { siteConfig } from "@/config/site";

export function ContactForm({ presetSubject }: { presetSubject?: string }) {
  const t = useTranslations("Contact.form");
  const desk = useTranslations("Contact.desk");
  const formRef = useRef<HTMLFormElement>(null);
  const valid = useFormValidity(formRef);
  const locale = useLocale();
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: presetSubject ?? "",
    message: "",
    company: "",
  });
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, locale }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error("failed");
      setStatus("success");
      setForm({
        name: "",
        email: "",
        subject: presetSubject ?? "",
        message: "",
        company: "",
      });
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="flex flex-col items-center rounded-md border border-line bg-surface p-8 text-center">
        <CheckCircle2 className="size-12 text-success" />
        <p className="mt-4 text-lg text-ink">{t("success")}</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("name")}>
          <input
            className="input"
            placeholder={t("namePlaceholder")}
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            required
          />
        </Field>
        <Field label={t("email")}>
          <input
            type="email"
            className="input"
            placeholder={t("emailPlaceholder")}
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            required
          />
        </Field>
        <Field label={t("subject")} className="sm:col-span-2">
          <input
            className="input"
            value={form.subject}
            onChange={(e) => update("subject", e.target.value)}
          />
        </Field>
      </div>

      <Field label={t("message")}>
        <textarea
          className="input min-h-32 py-2.5"
          placeholder={desk("messagePlaceholder")}
          value={form.message}
          onChange={(e) => update("message", e.target.value)}
          required
        />
      </Field>

      {/* Honeypot */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
        value={form.company}
        onChange={(e) => update("company", e.target.value)}
      />

      <button
        type="submit"
        disabled={status === "submitting" || !valid}
        aria-busy={status === "submitting"}
        className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand px-8 text-base font-medium text-white transition-colors hover:bg-brand-hover disabled:pointer-events-none disabled:opacity-40 sm:w-auto"
      >
        {status === "submitting" && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {t("send")}
      </button>

      {status === "error" && (
        <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {t("error", { email: siteConfig.contact.email })}
        </p>
      )}
    </form>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </span>
      {children}
    </label>
  );
}
