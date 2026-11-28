"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Horizontal, snap-scrolling row (Airbnb's listing rails). Touch and trackpad
 * scroll natively; the round arrow buttons page by one viewport of cards and
 * disable themselves at either end. Works in RTL, where scrollLeft runs from
 * 0 down to negative values.
 */
export function Rail({
  heading,
  action,
  children,
  label,
  itemClassName = "w-[82%] sm:w-[46%] lg:w-[31%] xl:w-[23.5%]",
  previousLabel,
  nextLabel,
  tone = "light",
}: {
  heading: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  label: string;
  itemClassName?: string;
  previousLabel: string;
  nextLabel: string;
  tone?: "light" | "dark";
}) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const travelled = Math.abs(el.scrollLeft);
    setEdges({ start: travelled < 4, end: travelled + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const page = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const arrow = cn(
    "inline-flex size-9 items-center justify-center rounded-full border transition-[opacity,background-color,transform] duration-200 active:scale-95 disabled:cursor-default disabled:opacity-30",
    tone === "dark" ? "border-white/30 text-white hover:enabled:bg-white/10" : "border-line-strong bg-canvas text-ink hover:enabled:shadow-card",
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0">{heading}</div>
        <div className="flex shrink-0 items-center gap-3">
          {action}
          <div className="hidden items-center gap-2 sm:flex">
            <button type="button" className={arrow} onClick={() => page(-1)} disabled={edges.start} aria-label={previousLabel}>
              <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
            </button>
            <button type="button" className={arrow} onClick={() => page(1)} disabled={edges.end} aria-label={nextLabel}>
              <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <ul
        ref={track}
        onScroll={measure}
        aria-label={label}
        className="rail-track -mx-6 mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-6 px-6 pb-4 lg:-mx-10 lg:scroll-px-10 lg:px-10"
      >
        {Children.map(children, (child) => (
          <li className={cn("shrink-0 snap-start", itemClassName)}>{child}</li>
        ))}
      </ul>
    </div>
  );
}
