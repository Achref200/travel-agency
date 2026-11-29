"use client";

import { useSyncExternalStore } from "react";

// Every date in the platform is Istanbul time; the sign-in screens show it.
const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const subscribe = (tick: () => void) => {
  const id = setInterval(tick, 10_000);
  return () => clearInterval(id);
};
// The current minute: stable between renders, so React re-renders once a minute.
const minute = () => Math.floor(Date.now() / 60_000);

export function IstanbulClock({ className }: { className?: string }) {
  const now = useSyncExternalStore(subscribe, minute, () => null);
  return (
    <span className={className}>
      Istanbul <time className="tabular-nums">{now == null ? "--:--" : format.format(new Date(now * 60_000))}</time>
    </span>
  );
}
