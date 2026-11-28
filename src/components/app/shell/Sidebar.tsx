"use client";

import { useEffect, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersistentFlag } from "./use-persistent-flag";

export type NavItem = { href: string; label: string; icon: ComponentType<{ className?: string }>; count?: number; exact?: boolean };
/** `defaultFolded`: start closed until the person opens it (rarely used sections). */
export type NavSection = { id: string; label?: string; items: NavItem[]; defaultFolded?: boolean };

const tones = {
  light: {
    aside: "bg-surface border-e border-line text-ink",
    item: "text-ink hover:bg-soft",
    active: "bg-brand text-white",
    section: "text-muted hover:text-ink",
    badge: "bg-brand text-white",
    badgeActive: "bg-white text-brand",
    muted: "text-muted",
  },
  navy: {
    aside: "bg-sea text-white",
    item: "text-white/75 hover:bg-white/[0.08] hover:text-white",
    active: "bg-white text-sea",
    section: "text-white/50 hover:text-white",
    badge: "bg-gold text-sea",
    badgeActive: "bg-sea text-white",
    muted: "text-white/55",
  },
} as const;

/**
 * Sidebar shared by the back office (light) and partner space (navy).
 * - Sections fold and unfold individually; the choice is remembered.
 * - The whole bar collapses to an icon rail on desktop (remembered too).
 * - On phones it is a drawer opened from the app bar.
 */
export function Sidebar({
  brand,
  sections,
  tone,
  storageKey,
  mobileOpen,
  onMobileClose,
  footer,
}: {
  brand: ReactNode;
  sections: NavSection[];
  tone: keyof typeof tones;
  storageKey: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
  footer?: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = usePersistentFlag(`${storageKey}:collapsed`, false);
  const t = tones[tone];

  useEffect(() => {
    onMobileClose();
    // Close the drawer whenever the route changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Most specific match wins, so /admin/partners/applications does not also light up /admin/partners.
  const allHrefs = sections.flatMap((s) => s.items.map((i) => i.href));
  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    if (!(pathname === item.href || pathname.startsWith(`${item.href}/`))) return false;
    return !allHrefs.some((h) => h !== item.href && h.startsWith(item.href) && (pathname === h || pathname.startsWith(`${h}/`)));
  };

  return (
    <>
      <div className={cn("fixed inset-0 z-40 bg-black/40 md:hidden", mobileOpen ? "block" : "hidden")} onClick={onMobileClose} aria-hidden />
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex flex-col transition-[width,transform] duration-200 md:sticky md:top-0 md:h-dvh md:translate-x-0",
          t.aside,
          collapsed ? "md:w-[4.5rem]" : "md:w-64",
          "w-72",
          mobileOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full md:rtl:translate-x-0",
        )}
        aria-label="Main navigation"
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-2 px-4", collapsed && "md:justify-center md:px-2")}>
          <div className={cn("min-w-0 flex-1", collapsed && "md:hidden")}>{brand}</div>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className={cn("hidden size-9 items-center justify-center rounded-sm md:inline-flex", t.item)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-4 rtl:-scale-x-100" /> : <PanelLeftClose className="size-4 rtl:-scale-x-100" />}
          </button>
          <button type="button" onClick={onMobileClose} className={cn("inline-flex size-9 items-center justify-center rounded-sm md:hidden", t.item)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {sections.map((section) => (
            <SidebarSection key={section.id} section={section} storageKey={storageKey} collapsed={collapsed} tone={tone} isActive={isActive} />
          ))}
        </nav>

        {footer && <div className={cn("border-t px-3 py-3", tone === "navy" ? "border-white/10" : "border-line-soft", collapsed && "md:hidden")}>{footer}</div>}
      </aside>
    </>
  );
}

function SidebarSection({
  section,
  storageKey,
  collapsed,
  tone,
  isActive,
}: {
  section: NavSection;
  storageKey: string;
  collapsed: boolean;
  tone: keyof typeof tones;
  isActive: (item: NavItem) => boolean;
}) {
  const t = tones[tone];
  const [folded, setFolded] = usePersistentFlag(`${storageKey}:section:${section.id}`, section.defaultFolded ?? false);
  const waiting = section.items.reduce((n, i) => n + (i.count ?? 0), 0);
  const open = collapsed || !section.label || !folded;

  return (
    <div className="mt-2 first:mt-0">
      {section.label && !collapsed && (
        <button
          type="button"
          onClick={() => setFolded(!folded)}
          aria-expanded={!folded}
          className={cn("flex w-full items-center justify-between rounded-sm px-3 pb-1.5 pt-3 text-xs font-semibold", t.section)}
        >
          <span>
            {section.label}
            {folded && waiting > 0 && <span className={cn("ms-2 rounded-full px-1.5 tabular-nums", t.badge)}>{waiting}</span>}
          </span>
          <ChevronDown className={cn("size-3.5 transition-transform", folded && "-rotate-90 rtl:rotate-90")} aria-hidden />
        </button>
      )}
      {collapsed && section.label && <div className={cn("mx-3 my-2 hidden h-px md:block", tone === "navy" ? "bg-white/10" : "bg-line-soft")} />}
      <div className={cn("grid transition-[grid-template-rows] duration-200", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <ul className="min-h-0 overflow-hidden space-y-0.5">
          {section.items.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors",
                    active ? t.active : t.item,
                    collapsed && "md:justify-center md:px-0",
                  )}
                >
                  <Icon className="size-[1.1rem] shrink-0" aria-hidden />
                  <span className={cn("truncate", collapsed && "md:sr-only")}>{item.label}</span>
                  {!!item.count && (
                    <span
                      className={cn(
                        "ms-auto rounded-full px-1.5 text-xs font-semibold tabular-nums",
                        active ? t.badgeActive : t.badge,
                        collapsed && "md:absolute md:end-1 md:top-0.5 md:ms-0",
                      )}
                      aria-label={`${item.count} waiting`}
                    >
                      {item.count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
