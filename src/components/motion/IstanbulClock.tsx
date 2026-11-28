"use client";

import { useSyncExternalStore } from "react";

/* One shared minute ticker for every clock on the page. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
function schedule() {
  // Fire just after the next minute boundary, then every minute.
  timer = setTimeout(() => {
    listeners.forEach((l) => l());
    schedule();
  }, 60_000 - (Date.now() % 60_000) + 50);
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) schedule();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}
const minute = () => Math.floor(Date.now() / 60_000);

/**
 * The current time in Istanbul, in the visitor's language. Rendered only in
 * the browser (the server snapshot is empty), so server HTML and the first
 * client render always agree; the time appears on hydration.
 */
export function IstanbulClock({ locale, className }: { locale: string; className?: string }) {
  const now = useSyncExternalStore(subscribe, minute, () => 0);
  const text = now
    ? new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(now * 60_000))
    : "--:--";
  return (
    <time className={className} dir="ltr" suppressHydrationWarning>
      {text}
    </time>
  );
}
