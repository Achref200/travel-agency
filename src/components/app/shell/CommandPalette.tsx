"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { CornerDownLeft, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";

type Hit = { group: string; title: string; subtitle?: string; href: string };

/**
 * ⌘K / Ctrl+K global search. Debounced server search scoped to the user's
 * role; arrow keys move, Enter opens. The trigger button shows the shortcut
 * so it is discoverable for people who never use keyboard shortcuts.
 */
export function CommandPalette({ placeholder, tone = "light" }: { placeholder: string; tone?: "light" | "navy" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = res.ok ? ((await res.json()) as { hits: Hit[] }) : { hits: [] };
        setHits(data.hits);
        setActive(0);
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const shown = query.trim().length < 2 ? [] : hits;
  const go = (hit: Hit) => {
    setOpen(false);
    setQuery("");
    router.push(hit.href);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      go(shown[active]);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className={cn(
          "flex h-10 w-full max-w-md items-center gap-2.5 rounded-full border px-4 text-sm transition-colors",
          tone === "navy" ? "border-white/15 bg-white/5 text-white/70 hover:bg-white/10" : "border-line bg-soft text-muted hover:border-line-strong",
        )}
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate text-start">{placeholder}</span>
        <kbd className="hidden rounded border border-current/20 px-1.5 text-[0.7rem] font-medium opacity-70 sm:inline">Ctrl K</kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/40" />
        {/* Phones: full screen, like Spotlight (keyboard and results both fit). From 640px: a centred box. */}
        <Dialog.Content className="menu-pop fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-surface focus:outline-none sm:inset-x-0 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:block sm:h-auto sm:w-[calc(100vw-1.5rem)] sm:max-w-xl sm:rounded-md sm:border sm:border-line sm:shadow-card">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">Search reservations, partners, vouchers and the catalogue</Dialog.Description>
          <div className="flex items-center gap-3 border-b border-line-soft px-4">
            <Search className="size-5 shrink-0 text-muted" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
              aria-label="Search"
              role="combobox"
              aria-expanded={shown.length > 0}
              aria-controls="command-results"
              aria-activedescendant={shown[active] ? `cmd-${active}` : undefined}
            />
            {loading && <Loader2 className="size-4 animate-spin text-muted" aria-hidden />}
            <Dialog.Close className="-me-1 h-10 shrink-0 px-2 text-sm font-medium text-brand sm:hidden">Cancel</Dialog.Close>
          </div>
          <ul id="command-results" ref={listRef} role="listbox" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:max-h-[55vh] sm:flex-none">
            {query.trim().length < 2 ? (
              <li className="px-3 py-8 text-center text-sm text-muted">Type at least two letters — a reference, a name, a code, a hotel.</li>
            ) : shown.length === 0 && !loading ? (
              <li className="px-3 py-8 text-center text-sm text-muted">Nothing matches “{query.trim()}”.</li>
            ) : (
              shown.map((hit, i) => (
                <li key={`${hit.href}-${i}`}>
                  {(i === 0 || shown[i - 1].group !== hit.group) && <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted first:pt-1">{hit.group}</p>}
                  <button
                    type="button"
                    id={`cmd-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(hit)}
                    className={cn("flex w-full items-center gap-3 rounded-sm px-3 py-3 text-start active:bg-soft sm:py-2.5", i === active ? "bg-soft" : "")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{hit.title}</span>
                      {hit.subtitle && <span className="block truncate text-xs text-muted">{hit.subtitle}</span>}
                    </span>
                    {i === active && <CornerDownLeft className="size-4 text-muted" aria-hidden />}
                  </button>
                </li>
              ))
            )}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
