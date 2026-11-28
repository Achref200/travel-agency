"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; body: string | null; href: string | null; readAt: string | null; createdAt: string };
type Feed = { unread: number; items: Item[] };

const POLL_MS = 20_000;
const ago = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/**
 * Live notification bell. Polls while the tab is visible (and once on
 * focus), announces anything new as a toast with a link, and opens a short
 * feed in a popover. Polling instead of WebSockets: it works on Hostinger's
 * shared Node hosting, costs one indexed query, and pauses in hidden tabs.
 */
export function NotificationsBell({ allHref, tone = "light" }: { allHref: string; tone?: "light" | "navy" }) {
  const router = useRouter();
  const [feed, setFeed] = useState<Feed>({ unread: 0, items: [] });
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as Feed;
      if (seen.current) {
        for (const n of next.items) {
          if (!seen.current.has(n.id) && !n.readAt) {
            toast(n.title, {
              description: n.body ?? undefined,
              action: n.href ? { label: "Open", onClick: () => router.push(n.href!) } : undefined,
            });
          }
        }
        // New activity usually means the current page's numbers changed too.
        if (next.items.some((n) => !seen.current!.has(n.id))) router.refresh();
      }
      seen.current = new Set(next.items.map((n) => n.id));
      setFeed(next);
    } catch {
      /* offline: the NetworkStatus banner already says so */
    }
  }, [router]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const markAll = async () => {
    await fetch("/api/notifications/read", { method: "POST" }).catch(() => null);
    load();
  };

  return (
    <Popover.Root>
      <Popover.Trigger
        className={cn(
          "relative inline-flex size-10 items-center justify-center rounded-full transition-colors",
          tone === "navy" ? "text-white hover:bg-white/10" : "text-ink hover:bg-soft",
        )}
        aria-label={feed.unread ? `Notifications, ${feed.unread} unread` : "Notifications"}
      >
        <Bell className="size-5" />
        {feed.unread > 0 && (
          <span className="absolute end-1 top-1 min-w-[1.1rem] rounded-full bg-danger px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-white tabular-nums">
            {feed.unread > 9 ? "9+" : feed.unread}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="menu-pop z-50 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-md border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {feed.unread > 0 && (
              <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>
          {feed.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">You are all caught up.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line-soft overflow-y-auto">
              {feed.items.map((n) => (
                <li key={n.id}>
                  <Popover.Close asChild>
                    <Link href={n.href ?? allHref} className="flex gap-3 px-4 py-3 hover:bg-soft">
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand")} />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-sm", !n.readAt && "font-semibold")}>{n.title}</span>
                        {n.body && <span className="block truncate text-xs text-muted">{n.body}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{ago(n.createdAt)}</span>
                    </Link>
                  </Popover.Close>
                </li>
              ))}
            </ul>
          )}
          <Popover.Close asChild>
            <Link href={allHref} className="block border-t border-line-soft px-4 py-2.5 text-center text-sm font-medium text-ink hover:bg-soft">
              See all notifications
            </Link>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
