"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  Building2,
  CalendarCheck,
  Car,
  ExternalLink,
  FileClock,
  Flag,
  HelpCircle,
  Hotel,
  Images,
  Inbox, Activity,
  LayoutDashboard,
  Mail,
  MapPinned,
  QrCode,
  Quote,
  Route as RouteIcon,
  Settings2,
  UserPlus,
  Users,
  UsersRound,
  KeyRound,
} from "lucide-react";
import { resources } from "@/lib/admin/resources";
import { siteConfig } from "@/config/site";
import { AppShell, type PanelTheme } from "@/components/app/shell/AppShell";
import { BrandDisc } from "@/components/app/BrandMark";
import type { NavSection } from "@/components/app/shell/Sidebar";

const CONTENT_ICONS: Record<string, NavSection["items"][number]["icon"]> = {
  tours: MapPinned,
  routes: RouteIcon,
  vehicles: Car,
  faq: HelpCircle,
  gallery: Images,
  team: Users,
  milestones: Flag,
  hotels: Hotel,
  testimonials: Quote,
};

export type AdminCounts = { applications: number; reservations: number; signIns: number };

/** Back office frame: sections by job, admin-only sections hidden for staff. */
export function AdminShell({
  user,
  permissions,
  counts,
  children,
}: {
  user: { name: string; email: string; role: string; theme: PanelTheme; locale: string };
  permissions: readonly string[];
  counts: AdminCounts;
  children: ReactNode;
}) {
  const can = (p: string) => permissions.includes(p);

  const sections: NavSection[] = [
    { id: "overview", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
    {
      id: "operations",
      label: "Operations",
      items: [
        { href: "/admin/reservations", label: "Reservations", icon: BookOpenCheck, count: counts.reservations },
        { href: "/admin/vouchers", label: "Vouchers", icon: QrCode },
      ],
    },
    {
      id: "partners",
      label: "Partners",
      items: [
        { href: "/admin/partners/applications", label: "Applications", icon: UserPlus, count: counts.applications },
        { href: "/admin/partners", label: "Partners", icon: Building2 },
        ...(can("partners.approveLogin") ? [{ href: "/admin/sign-in-requests", label: "Sign-in requests", icon: KeyRound, count: counts.signIns }] : []),
      ],
    },
    ...(can("content.manage")
      ? [
          {
            id: "content",
            label: "Website content",
            defaultFolded: true,
            items: resources.map((r) => ({ href: `/admin/${r.key}`, label: r.label, icon: CONTENT_ICONS[r.key] ?? LayoutDashboard })),
          },
          {
            id: "requests",
            label: "Website requests",
            defaultFolded: true,
            items: [
              { href: "/admin/bookings", label: "Booking requests", icon: CalendarCheck },
              { href: "/admin/messages", label: "Messages", icon: Mail },
            ],
          },
        ]
      : []),
    ...(can("team.manage")
      ? [
          {
            id: "admin",
            label: "Administration",
            items: [
              { href: "/admin/team", label: "Team", icon: UsersRound },
              { href: "/admin/settings", label: "Booking rules", icon: Settings2 },
              { href: "/admin/audit", label: "Audit log", icon: FileClock },
              { href: "/admin/mailbox", label: "Sent emails", icon: Inbox },
              { href: "/admin/system", label: "System check", icon: Activity },
            ],
          },
        ]
      : []),
  ];

  return (
    <AppShell
      tone="navy"
      homeHref="/admin"
      storageKey="admin-nav"
      brand={
        <Link href="/admin" className="flex items-center gap-2.5 leading-tight">
          <BrandDisc className="size-8" />
          <span>
            <span className="block text-[1.05rem] font-bold text-white" dir="ltr">
              {siteConfig.name}
              <span className="text-gold">.</span>
            </span>
            <span className="block text-xs text-white/55">Back office</span>
          </span>
        </Link>
      }
      sections={sections}
      bottomNav={[
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
        { href: "/admin/reservations", label: "Reservations", icon: BookOpenCheck, count: counts.reservations },
        { href: "/admin/vouchers", label: "Vouchers", icon: QrCode },
        { href: "/admin/partners", label: "Partners", icon: Building2, count: counts.applications + counts.signIns, match: "/admin/partners" },
      ]}
      user={{ name: user.name, email: user.email, roleLabel: user.role === "ADMIN" ? "Administrator" : "Staff", theme: user.theme, locale: user.locale }}
      profileLinks={[
        ...(can("team.manage") ? [{ href: "/admin/team", label: "Team" }] : []),
      ]}
      notificationsHref="/admin/notifications"
      loginPath="/admin/login"
      searchPlaceholder="Search reservations, partners, vouchers…"
      moreFooter={
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3.5 text-base text-ink active:bg-soft">
          <span className="flex items-center gap-2.5">
            <ExternalLink className="size-4 text-muted" aria-hidden /> View website
          </span>
        </a>
      }
      sidebarFooter={
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm text-white/70 hover:bg-white/[0.08] hover:text-white">
          <ExternalLink className="size-4" aria-hidden /> View website
        </a>
      }
    >
      {children}
    </AppShell>
  );
}
