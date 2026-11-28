"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StoryStep = { title: string; body: string; visual: ReactNode };

/**
 * The three partnership steps as a scroll story. On wide screens the step
 * list stays pinned on the left while a product screen for each step scrolls
 * past on the right; the step whose screen is centred lights up. On phones
 * every step is shown in order with its screen, nothing pinned.
 */
export function PartnershipStory({ title, lead, steps }: { title: string; lead: string; steps: StoryStep[] }) {
  const [active, setActive] = useState(0);
  const panels = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      // A thin band across the middle of the viewport decides which step is current.
      { rootMargin: "-45% 0px -45% 0px" },
    );
    panels.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
      <div className="lg:sticky lg:top-32 lg:self-start">
        <h2 className="text-balance text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-white md:text-[2.75rem]">{title}</h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-white/70 md:text-lg">{lead}</p>
        <ol className="relative mt-10 hidden space-y-1 lg:block">
          <span aria-hidden className="absolute inset-y-2 start-[0.9375rem] w-px bg-white/15" />
          <span
            aria-hidden
            className="absolute start-[0.9375rem] top-2 w-px origin-top bg-gold transition-[height] duration-500 ease-out"
            style={{ height: `calc(${(active / Math.max(steps.length - 1, 1)) * 100}% - 1rem)` }}
          />
          {steps.map((s, i) => (
            <li key={s.title} aria-current={active === i ? "step" : undefined} className="relative flex gap-5 py-3">
              <span
                className={cn(
                  "relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums transition-colors duration-300",
                  active >= i ? "border-gold bg-gold text-brand" : "border-white/25 bg-brand text-white/50",
                )}
              >
                {i + 1}
              </span>
              <span className={cn("transition-opacity duration-300", active === i ? "opacity-100" : "opacity-45")}>
                <span className="block text-lg font-semibold text-white">{s.title}</span>
                <span className="mt-1 block max-w-sm text-sm leading-relaxed text-white/70">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-6 lg:space-y-0">
        {steps.map((s, i) => (
          <div
            key={s.title}
            ref={(el) => {
              panels.current[i] = el;
            }}
            data-step={i}
            className="flex flex-col justify-center lg:min-h-[78vh]"
          >
            <div className="mb-5 lg:hidden">
              <span className="text-sm font-semibold tabular-nums text-gold">{i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold text-white">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-white/70">{s.body}</p>
            </div>
            <div className="story-card">{s.visual}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
