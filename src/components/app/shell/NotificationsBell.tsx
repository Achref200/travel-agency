"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; body: string | null; href: string | null; readAt: string | null; createdAt: string };
type Feed = { unread: number; items: Item[] };

const POLL_MS = 20_000;
/** With desktop alerts on, a background tab still checks, less often. */
const HIDDEN_POLL_MS = 60_000;

type AlertPermission = NotificationPermission | "unsupported";
const alertPermission = (): AlertPermission => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");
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
 * shared Node hosting and costs one indexed query.
 *
 * Desktop alerts are opt-in from the bell (the browser asks only when the
 * person clicks). Once allowed, a background tab keeps checking every minute
 * and new items appear as system notifications that open the right page.
 */
export function NotificationsBell({ allHref, tone = "light" }: { allHref: string; tone?: "light" | "navy" }) {
  const router = useRouter();
  const [feed, setFeed] = useState<Feed>({ unread: 0, items: [] });
  const seen = useRef<Set<string> | null>(null);
  // Read once on the client; the row that uses it only renders inside the popover (never in server HTML).
  const [permission, setPermission] = useState<AlertPermission>(alertPermission);

  const enableAlerts = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") toast.success("Desktop alerts are on for this browser");
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as Feed;
      if (seen.current) {
        for (const n of next.items) {
          if (!seen.current.has(n.id) && !n.readAt) {
            if (document.visibilityState !== "visible" && alertPermission() === "granted") {
              const alert = new Notification(n.title, { body: n.body ?? undefined, tag: n.id, icon: "/logo.jpg" });
              alert.onclick = () => {
                window.focus();
                if (n.href) router.push(n.href);
                alert.close();
              };
            }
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
    let lastHidden = 0;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") return load();
      // Hidden tab: only worth checking when desktop alerts can show the result.
      if (alertPermission() === "granted" && Date.now() - lastHidden >= HIDDEN_POLL_MS) {
        lastHidden = Date.now();
        load();
      }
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

  const label = feed.unread ? `Notifications, ${feed.unread} unread` : "Notifications";
  const badge = feed.unread > 0 && (
    <span className="absolute end-1 top-1 min-w-[1.1rem] rounded-full bg-danger px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-white tabular-nums">
      {feed.unread > 9 ? "9+" : feed.unread}
    </span>
  );

  return (
    <>
    {/* Phones: the bell opens the full Notifications screen (with its settings). */}
    <Link
      href={allHref}
      aria-label={label}
      className={cn("relative inline-flex size-10 items-center justify-center rounded-full transition-colors md:hidden", tone === "navy" ? "text-white active:bg-white/10" : "text-ink active:bg-soft")}
    >
      <Bell className="size-5" aria-hidden />
      {badge}
    </Link>
    <div className="hidden md:block">
    <Popover.Root>
      <Popover.Trigger
        className={cn(
          "relative inline-flex size-10 items-center justify-center rounded-full transition-colors",
          tone === "navy" ? "text-white hover:bg-white/10" : "text-ink hover:bg-soft",
        )}
        aria-label={label}
      >
        <Bell className="size-5" />
        {badge}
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
          {permission === "default" && (
            <button type="button" onClick={enableAlerts} className="flex w-full items-center gap-2 border-t border-line-soft px-4 py-2.5 text-start text-sm text-ink hover:bg-soft">
              <BellRing className="size-4 text-muted" aria-hidden />
              Turn on desktop alerts
            </button>
          )}
          {permission === "denied" && (
            <p className="border-t border-line-soft px-4 py-2.5 text-xs text-muted">Desktop alerts are blocked for this site. Allow notifications in the browser&apos;s site settings to receive them.</p>
          )}
          <Popover.Close asChild>
            <Link href={allHref} className="block border-t border-line-soft px-4 py-2.5 text-center text-sm font-medium text-ink hover:bg-soft">
              See all notifications
            </Link>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    </div>
    </>
  );
}
