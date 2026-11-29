"use client";

import { useRef } from "react";
import { Search } from "lucide-react";

export type ToolbarSelect = { name: string; label: string; value: string; options: { value: string; label: string }[] };

/**
 * Catalogue search and filters. A plain GET form (works without JS, links are
 * shareable); with JS, any change applies at once and typing applies on Enter.
 */
export function CatalogToolbar({ action, q, placeholder, selects }: { action: string; q: string; placeholder: string; selects: ToolbarSelect[] }) {
  const form = useRef<HTMLFormElement>(null);
  const pill = "h-10 rounded-full border border-line bg-surface px-4 text-sm text-ink outline-none transition-colors hover:border-ink focus-visible:border-ink";

  return (
    <form ref={form} action={action} role="search" className="flex flex-wrap items-center gap-2" onChange={(e) => (e.target as HTMLElement).tagName === "SELECT" && form.current?.requestSubmit()}>
      <label className="relative min-w-0 flex-1 basis-60">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input name="q" defaultValue={q} placeholder={placeholder} className={`${pill} w-full ps-10`} />
      </label>
      <div className="rail-track -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0">
      {selects.map((s) => (
        <label key={s.name} className="relative shrink-0">
          <span className="sr-only">{s.label}</span>
          <select name={s.name} defaultValue={s.value} className={`${pill} pe-8`}>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      </div>
      <noscript>
        <button className={pill}>Apply</button>
      </noscript>
    </form>
  );
}
