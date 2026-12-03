"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Languages } from "lucide-react";
import type { AdminResource, AdminField } from "@/lib/admin/resources";
import { LOCALES } from "@/lib/admin/resources";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { ImageListField } from "@/components/admin/ImageListField";
import { submitKeepingValues } from "@/components/app/forms";
import { cn } from "@/lib/utils";

type FormState = { error?: string } | undefined;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Record = { [k: string]: any };

const LOCALE_LABEL: globalThis.Record<string, string> = {
  en: "English",
  tr: "Türkçe",
  ar: "العربية",
  fr: "Français",
};

export function ResourceForm({
  resource,
  record,
  action,
}: {
  resource: AdminResource;
  record: Record;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, saving] = useActionState(action, undefined);

  return (
    <form action={formAction} onSubmit={(e) => submitKeepingValues(e, formAction)} className="max-w-2xl space-y-7">
      {resource.fields.map((field) => (
        <FieldInput key={field.name} field={field} value={record[field.name]} />
      ))}

      {state?.error && (
        <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3 border-t border-line pt-6">
        <SubmitButton pending={saving} />
        <Link
          href={`/admin/${resource.key}`}
          className="inline-flex h-11 items-center rounded-full px-5 text-sm text-muted hover:text-ink"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

function SubmitButton({ pending }: { pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-ink disabled:opacity-60"
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      Save
    </button>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1.5 block text-sm font-medium text-ink">{children}</span>
  );
}

function Help({ children }: { children?: string }) {
  if (!children) return null;
  return <span className="mt-1 block text-xs text-faint">{children}</span>;
}

function FieldInput({ field, value }: { field: AdminField; value: unknown }) {
  if (field.type === "boolean") {
    return (
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name={field.name}
          defaultChecked={Boolean(value)}
          className="size-4 accent-[var(--color-gold)]"
        />
        <span className="text-sm font-medium text-ink">{field.label}</span>
      </label>
    );
  }

  if (field.type === "localized") {
    return <LocalizedField field={field} value={value} />;
  }

  if (field.type === "localizedList") {
    return <LocalizedListField field={field} value={value} />;
  }

  if (field.type === "select") {
    return (
      <div>
        <Label>{field.label}</Label>
        <select
          name={field.name}
          defaultValue={(value as string) ?? field.options?.[0]}
          className="input"
        >
          {field.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <Help>{field.help}</Help>
      </div>
    );
  }

  if (field.type === "image") {
    return (
      <ImageUploadField
        name={field.name}
        label={field.label}
        value={(value as string) ?? ""}
        help={field.help}
      />
    );
  }

  if (field.type === "imageList") {
    return (
      <ImageListField
        name={field.name}
        label={field.label}
        value={Array.isArray(value) ? (value as string[]) : []}
        help={field.help}
      />
    );
  }

  if (field.type === "address") {
    return <AddressField field={field} value={value} />;
  }

  const isNumber = field.type === "number";
  const isArea = field.type === "textarea";

  return (
    <div>
      <Label>{field.label}</Label>
      {isArea ? (
        <textarea
          name={field.name}
          defaultValue={(value as string) ?? ""}
          rows={4}
          className={cn("input min-h-24 py-2")}
        />
      ) : (
        <input
          type={isNumber ? "number" : "text"}
          step={isNumber ? "any" : undefined}
          name={field.name}
          defaultValue={(value as string | number) ?? ""}
          className="input"
        />
      )}
      <Help>{field.help}</Help>
    </div>
  );
}

// ── Auto-translate (MyMemory via /api/admin/translate) ──────────────────────

async function requestTranslations(
  text: string,
  from: string,
  to: readonly string[],
): Promise<globalThis.Record<string, string>> {
  const res = await fetch("/api/admin/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, from, to }),
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; translations?: globalThis.Record<string, string> } | null;
  if (res.status === 401) throw new Error("Your session has ended. Sign in again, then translate.");
  // The server explains why (allowance used up, service busy…); show that.
  if (!res.ok || !data?.ok) throw new Error(data?.message ?? "Translation failed. Please try again.");
  return data.translations ?? {};
}

function TranslateControl({
  from,
  setFrom,
  busy,
  onRun,
}: {
  from: string;
  setFrom: (v: string) => void;
  busy: boolean;
  onRun: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-faint">from</span>
      <select
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs"
        aria-label="Source language"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_LABEL[l]}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onRun}
        disabled={busy}
        className="inline-flex h-7 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-medium text-ink transition-colors hover:border-gold/60 disabled:opacity-60"
      >
        {busy ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <Languages className="size-3" />
        )}
        Translate
      </button>
    </div>
  );
}

function LocalizedField({ field, value }: { field: AdminField; value: unknown }) {
  const initial = (value ?? {}) as globalThis.Record<string, string>;
  const [vals, setVals] = useState<globalThis.Record<string, string>>(() =>
    Object.fromEntries(LOCALES.map((l) => [l, initial[l] ?? ""])),
  );
  const [from, setFrom] = useState("en");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();

  async function translate() {
    setErr(undefined);
    if (!vals[from]?.trim()) {
      setErr("Fill the source language first.");
      return;
    }
    setBusy(true);
    try {
      const out = await requestTranslations(
        vals[from],
        from,
        LOCALES.filter((l) => l !== from),
      );
      setVals((v) => ({ ...v, ...out }));
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Translation failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">{field.label}</span>
        <TranslateControl from={from} setFrom={setFrom} busy={busy} onRun={translate} />
      </div>
      <div className="space-y-2">
        {LOCALES.map((loc) => (
          <div key={loc} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-xs uppercase text-faint">
              {LOCALE_LABEL[loc]}
            </span>
            <input
              name={`${field.name}.${loc}`}
              value={vals[loc] ?? ""}
              onChange={(e) => setVals((v) => ({ ...v, [loc]: e.target.value }))}
              dir={loc === "ar" ? "rtl" : "ltr"}
              className="input"
            />
          </div>
        ))}
      </div>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
      <Help>{field.help}</Help>
    </div>
  );
}

function LocalizedListField({ field, value }: { field: AdminField; value: unknown }) {
  const arr = (Array.isArray(value) ? value : []) as globalThis.Record<
    string,
    string
  >[];
  const [vals, setVals] = useState<globalThis.Record<string, string>>(() =>
    Object.fromEntries(LOCALES.map((l) => [l, arr.map((x) => x[l] ?? "").join("\n")])),
  );
  const [from, setFrom] = useState("en");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();

  async function translate() {
    setErr(undefined);
    if (!vals[from]?.trim()) {
      setErr("Fill the source language first.");
      return;
    }
    setBusy(true);
    try {
      const out = await requestTranslations(
        vals[from],
        from,
        LOCALES.filter((l) => l !== from),
      );
      setVals((v) => ({ ...v, ...out }));
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Translation failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">{field.label}</span>
        <TranslateControl from={from} setFrom={setFrom} busy={busy} onRun={translate} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {LOCALES.map((loc) => (
          <div key={loc}>
            <span className="mb-1 block text-xs uppercase text-faint">
              {LOCALE_LABEL[loc]}
            </span>
            <textarea
              name={`${field.name}.${loc}`}
              value={vals[loc] ?? ""}
              onChange={(e) => setVals((v) => ({ ...v, [loc]: e.target.value }))}
              dir={loc === "ar" ? "rtl" : "ltr"}
              rows={4}
              className="input min-h-24 py-2"
            />
          </div>
        ))}
      </div>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
      <Help>{field.help}</Help>
    </div>
  );
}

// ── Structured address ──────────────────────────────────────────────────────

const ADDRESS_PARTS = [
  { key: "street", label: "Street", placeholder: "Mesrutiyet Cd. No:12" },
  { key: "city", label: "City", placeholder: "Istanbul" },
  { key: "state", label: "District / State", placeholder: "Beyoglu" },
  { key: "zip", label: "Postal code", placeholder: "34430" },
  { key: "country", label: "Country", placeholder: "Türkiye" },
  { key: "lat", label: "Latitude", placeholder: "41.0331" },
  { key: "lng", label: "Longitude", placeholder: "28.9770" },
] as const;

/**
 * Address editor. Submits one JSON object under `field.name` so the generic
 * save action stores it in the existing `address` JSON column untouched.
 * Latitude/longitude are optional; when present the site links a precise map
 * pin instead of a text search.
 */
function AddressField({ field, value }: { field: AdminField; value: unknown }) {
  const initial = (
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {}
  ) as globalThis.Record<string, string>;

  const [parts, setParts] = useState<globalThis.Record<string, string>>(() =>
    Object.fromEntries(ADDRESS_PARTS.map((p) => [p.key, initial[p.key] ?? ""])),
  );

  return (
    <div>
      <Label>{field.label}</Label>
      <input type="hidden" name={field.name} value={JSON.stringify(parts)} />
      <div className="grid gap-3 sm:grid-cols-2">
        {ADDRESS_PARTS.map((part) => (
          <label key={part.key} className="block">
            <span className="mb-1 block text-xs text-muted">{part.label}</span>
            <input
              type="text"
              value={parts[part.key] ?? ""}
              placeholder={part.placeholder}
              onChange={(e) =>
                setParts((prev) => ({ ...prev, [part.key]: e.target.value }))
              }
              className="input"
            />
          </label>
        ))}
      </div>
      <Help>{field.help}</Help>
    </div>
  );
}
