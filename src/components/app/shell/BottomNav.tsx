"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { CircleEllipsis, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem, NavSection } from "./Sidebar";

export type BottomNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Pending count shown as a badge. */
  count?: number;
  /** Section prefix that keeps the tab active (defaults to href). Pages under it count as reached from this tab. */
  match?: string;
  /** Active only on the exact path (home tabs). */
  exact?: boolean;
};

const tabClass = (active: boolean) =>
  cn("relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors active:bg-soft", active ? "text-ink" : "text-muted");

function TabFace({ icon: Icon, label, count, active }: { icon: LucideIcon; label: string; count?: number; active: boolean }) {
  return (
    <>
      <span className="relative">
        <Icon className="size-[1.375rem]" strokeWidth={active ? 2.1 : 1.6} aria-hidden />
        {count ? (
          <span className="absolute -end-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-danger px-1 text-center text-[0.6rem] font-bold leading-[1.1rem] text-white tabular-nums">
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </span>
      <span className="max-w-full truncate px-1">{label}</span>
      {active && <span aria-hidden className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-gold" />}
    </>
  );
}

/**
 * Phone navigation: the main destinations in a bar at the bottom, within
 * thumb reach. Hidden from 768px, where the sidebar takes over.
 *
 * Everything the tabs do not reach (the back office has some twenty
 * sections) sits behind a last "More" tab: a sheet with every remaining
 * section, grouped as in the sidebar, as a grid of tiles. "More" lights up
 * while you are in one of them, as on iOS.
 */
export function BottomNav({ items, sections = [], moreFooter }: { items: BottomNavItem[]; sections?: NavSection[]; moreFooter?: ReactNode }) {
  const pathname = usePathname();
  const isActive = (i: BottomNavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.match ?? i.href}/`) || pathname === (i.match ?? i.href));

  // Sections the tabs already reach (same page, or under a tab's prefix) are not repeated under More.
  const reachedByTab = (href: string) => items.some((t) => t.href === href || (!t.exact && href.startsWith(`${t.match ?? t.href}/`)));
  const overflow = sections.map((s) => ({ ...s, items: s.items.filter((i) => !reachedByTab(i.href)) })).filter((s) => s.items.length > 0);
  const overflowHrefs = overflow.flatMap((s) => s.items.map((i) => i.href));
  // Most specific match wins (/admin/partners/applications is not /admin/partners).
  const tileActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    if (!(pathname === item.href || pathname.startsWith(`${item.href}/`))) return false;
    return !overflowHrefs.some((h) => h !== item.href && h.startsWith(item.href) && (pathname === h || pathname.startsWith(`${h}/`)));
  };
  const tabActive = items.some(isActive);
  const moreActive = !tabActive && overflow.some((s) => s.items.some(tileActive));
  const moreCount = overflow.reduce((n, s) => n + s.items.reduce((m, i) => m + (i.count ?? 0), 0), 0);
  const columns = items.length + (overflow.length ? 1 : 0);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-canvas/90 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
                <TabFace icon={item.icon} label={item.label} count={item.count} active={active} />
              </Link>
            </li>
          );
        })}
        {overflow.length > 0 && (
          <li>
            <Dialog.Root>
              <Dialog.Trigger className={tabClass(moreActive)} aria-label={moreCount ? `More sections, ${moreCount} waiting` : "More sections"}>
                <TabFace icon={CircleEllipsis} label="More" count={moreCount} active={moreActive} />
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/40" />
                <Dialog.Content className="dialog-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[1.25rem] bg-canvas shadow-card focus:outline-none">
                  <span aria-hidden className="mx-auto mt-2.5 block h-1 w-10 shrink-0 rounded-full bg-line-strong" />
                  <div className="flex items-baseline justify-between gap-3 px-5 pb-2 pt-3">
                    <Dialog.Title className="text-lg font-semibold text-ink">More</Dialog.Title>
                    <Dialog.Close className="-me-2 h-10 px-2 text-sm font-medium text-brand">Done</Dialog.Close>
                  </div>
                  <Dialog.Description className="sr-only">Every section that is not in the tab bar</Dialog.Description>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                    {overflow.map((section) => (
                      <section key={section.id} className="mt-3 first:mt-1">
                        {section.label && <h3 className="mb-2 px-1 text-sm font-medium text-muted">{section.label}</h3>}
                        <ul className="grid grid-cols-3 gap-2 min-[480px]:grid-cols-4">
                          {section.items.map((item) => {
                            const active = tileActive(item);
                            const Icon = item.icon;
                            return (
                              <li key={item.href}>
                                <Dialog.Close asChild>
                                  <Link
                                    href={item.href}
                                    aria-current={active ? "page" : undefined}
                                    className={cn(
                                      "relative flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-3 text-center transition-[background-color,transform] active:scale-[0.97]",
                                      active ? "border-brand bg-brand-soft text-ink" : "border-line-soft bg-surface text-ink active:bg-soft",
                                    )}
                                  >
                                    <Icon className="size-[1.375rem] shrink-0 text-ink" aria-hidden />
                                    <span className="line-clamp-2 text-[0.8rem] font-medium leading-tight [overflow-wrap:anywhere]">{item.label}</span>
                                    {!!item.count && (
                                      <span className="absolute end-1.5 top-1.5 min-w-[1.1rem] rounded-full bg-danger px-1 text-center text-[0.6rem] font-bold leading-[1.1rem] text-white tabular-nums" aria-label={`${item.count} waiting`}>
                                        {item.count > 9 ? "9+" : item.count}
                                      </span>
                                    )}
                                  </Link>
                                </Dialog.Close>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                    {moreFooter && <div className="mt-4">{moreFooter}</div>}
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </li>
        )}
      </ul>
    </nav>
  );
}
