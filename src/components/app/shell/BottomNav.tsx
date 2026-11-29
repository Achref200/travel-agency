"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type BottomNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Pending count shown as a badge. */
  count?: number;
  /** Section prefix that keeps the tab active (defaults to href). */
  match?: string;
  /** Active only on the exact path (home tabs). */
  exact?: boolean;
};

/**
 * Phone navigation: the main destinations in a bar at the bottom, within
 * thumb reach, like the apps agencies use all day. Hidden from 768px, where
 * the sidebar takes over. The drawer (app bar menu button) keeps the rest.
 */
export function BottomNav({ items }: { items: BottomNavItem[] }) {
  const pathname = usePathname();
  const isActive = (i: BottomNavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.match ?? i.href}/`) || pathname === (i.match ?? i.href));

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-canvas/90 backdrop-blur-xl md:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors active:bg-soft",
                  active ? "text-ink" : "text-muted",
                )}
              >
                <span className="relative">
                  <Icon className="size-[1.375rem]" strokeWidth={active ? 2.1 : 1.6} aria-hidden />
                  {item.count ? (
                    <span className="absolute -end-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-danger px-1 text-center text-[0.6rem] font-bold leading-[1.1rem] text-white tabular-nums">
                      {item.count > 9 ? "9+" : item.count}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate px-1">{item.label}</span>
                {active && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
