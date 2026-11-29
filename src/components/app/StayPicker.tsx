"use client";

import { useSyncExternalStore } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import { cn } from "@/lib/utils";

/** YYYY-MM-DD ↔ local Date at midnight (the picker works in local days). */
export const toDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const classNames = {
  root: "relative w-full",
  // Wrap, not row: the second month drops below whenever the column is too narrow for two.
  months: "flex flex-wrap gap-8",
  month: "w-full",
  month_caption: "flex h-10 items-center justify-center text-base font-semibold text-ink",
  nav: "absolute inset-x-0 top-0 flex h-10 items-center justify-between",
  button_previous: "inline-flex size-8 items-center justify-center rounded-full hover:bg-strong disabled:opacity-30",
  button_next: "inline-flex size-8 items-center justify-center rounded-full hover:bg-strong disabled:opacity-30",
  chevron: "size-4 fill-ink",
  month_grid: "mt-3 w-full border-collapse",
  weekdays: "flex",
  weekday: "flex-1 pb-2 text-center text-xs font-semibold text-muted",
  week: "flex",
  day: "flex-1 p-0 text-center",
  day_button:
    "mx-auto inline-flex size-10 items-center justify-center rounded-full text-sm text-ink hover:border hover:border-ink disabled:pointer-events-none",
  today: "font-bold",
  selected: "",
  range_start: "rounded-s-full bg-strong [&>button]:bg-ink [&>button]:text-canvas",
  range_end: "rounded-e-full bg-strong [&>button]:bg-ink [&>button]:text-canvas",
  range_middle: "bg-strong",
  disabled: "[&>button]:text-faint [&>button]:line-through [&>button]:decoration-faint/60",
  outside: "invisible",
  hidden: "invisible",
};

type Bounds = { first: string; last: string; blocked: string[] };

const WIDE = "(min-width: 640px)";
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
/**
 * Two months side by side on wide screens. The server snapshot is "narrow",
 * so server HTML and the first client render match (no hydration mismatch);
 * React then switches to two months after hydration if the screen is wide.
 */
const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

/**
 * Calendar that only offers what the server will accept: nothing before
 * today, nothing past the booking window, no blackout night. The server
 * re-checks every rule — this only spares partners a rejected request.
 */
export function StayPicker({
  mode,
  bounds,
  value,
  onChange,
}: {
  mode: "range" | "single";
  bounds: Bounds;
  value: { start: string; end: string };
  onChange: (next: { start: string; end: string }) => void;
}) {
  const first = toDay(bounds.first);
  const last = toDay(bounds.last);
  const blocked = bounds.blocked.map(toDay);
  const months = useWide() ? 2 : 1;

  const common = {
    startMonth: first,
    endMonth: last,
    numberOfMonths: months,
    weekStartsOn: 1 as const,
    showOutsideDays: false,
    classNames,
  };

  if (mode === "single") {
    return (
      <DayPicker
        {...common}
        mode="single"
        selected={value.start ? toDay(value.start) : undefined}
        onSelect={(d) => onChange({ start: d ? toIso(d) : "", end: "" })}
        disabled={[{ before: first }, { after: last }, ...blocked]}
        modifiersClassNames={{ selected: "[&>button]:bg-ink [&>button]:text-canvas" }}
      />
    );
  }

  const selected: DateRange | undefined = value.start ? { from: toDay(value.start), to: value.end ? toDay(value.end) : undefined } : undefined;
  const blockedSet = new Set(bounds.blocked);
  const choosingCheckOut = Boolean(selected?.from && !selected.to);

  /**
   * Mirrors checkStay() on the server. A night is what gets blocked, so:
   * - as check-in, a blocked day or the last window day is unavailable;
   * - as check-out, a day is available if no NIGHT before it is blocked —
   *   checking out on 28 Dec is fine, staying the night of the 28th is not.
   */
  const isDisabled = (day: Date) => {
    if (day < first || day > last) return true;
    if (!choosingCheckOut || day <= selected!.from!) return blockedSet.has(toIso(day)) || day >= last;
    for (let d = new Date(selected!.from!); d < day; d.setDate(d.getDate() + 1)) {
      if (blockedSet.has(toIso(d))) return true;
    }
    return false;
  };

  return (
    <DayPicker
      {...common}
      mode="range"
      min={1}
      selected={selected}
      disabled={isDisabled}
      onSelect={(range) => onChange({ start: range?.from ? toIso(range.from) : "", end: range?.to ? toIso(range.to) : "" })}
      className={cn(choosingCheckOut && "[&_.rdp-day]:cursor-pointer")}
    />
  );
}
