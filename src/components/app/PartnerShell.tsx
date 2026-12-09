"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BedDouble, BookOpenCheck, CarFront, Compass, LayoutDashboard, Mail, ReceiptText, UserRound } from "lucide-react";
import { siteConfig } from "@/config/site";
import { AppShell, type PanelTheme } from "@/components/app/shell/AppShell";
import { BrandDisc } from "@/components/app/BrandMark";
import type { NavSection } from "@/components/app/shell/Sidebar";

/** Partner space frame: book first, then the partner's own records. */
export function PartnerShell({
  user,
  company,
  code,
  pending,
  children,
}: {
  user: { name: string; email: string; theme: PanelTheme; locale: string };
  company: string;
  code: string;
  pending: number;
  children: ReactNode;
}) {
  const sections: NavSection[] = [
    { id: "overview", items: [{ href: "/partner", label: "Overview", icon: LayoutDashboard, exact: true }] },
    {
      id: "book",
      label: "Book",
      items: [
        { href: "/partner/catalog/hotels", label: "Hotels", icon: BedDouble },
        { href: "/partner/catalog/experiences", label: "Excursions", icon: Compass },
        { href: "/partner/catalog/transfers", label: "Transfers", icon: CarFront },
      ],
    },
    {
      id: "account",
      label: "My account",
      items: [
        { href: "/partner/bookings", label: "Reservations", icon: BookOpenCheck, count: pending },
        { href: "/partner/statement", label: "Statement", icon: ReceiptText },
        { href: "/partner/profile", label: "Profile", icon: UserRound },
      ],
    },
  ];

  return (
    <AppShell
      tone="navy"
      homeHref="/partner"
      storageKey="partner-nav"
      brand={
        <Link href="/partner" className="flex items-center gap-2.5 leading-tight">
          <BrandDisc className="size-8" />
          <span>
            <span className="block text-[1.05rem] font-bold text-white" dir="ltr">
              {siteConfig.name}
              <span className="text-gold">.</span>
            </span>
            <span className="block text-xs text-white/55">Partner space</span>
          </span>
        </Link>
      }
      sections={sections}
      bottomNav={[
        { href: "/partner", label: "Overview", icon: LayoutDashboard, exact: true },
        { href: "/partner/catalog/hotels", label: "Book", icon: BedDouble, match: "/partner/catalog" },
        { href: "/partner/bookings", label: "Reservations", icon: BookOpenCheck, count: pending },
        { href: "/partner/statement", label: "Statement", icon: ReceiptText },
        { href: "/partner/profile", label: "Profile", icon: UserRound },
      ]}
      user={{ name: user.name, email: user.email, roleLabel: `${company} · ${code}`, theme: user.theme, locale: user.locale }}
      profileLinks={[
        { href: "/partner/profile", label: "Profile and security" },
        { href: "/partner/statement", label: "Statement" },
      ]}
      notificationsHref="/partner/notifications"
      loginPath="/partner/login"
      searchPlaceholder="Search hotels, excursions, your reservations…"
      supportContact={{ label: "Email the desk", href: `mailto:${siteConfig.contact.email}`, display: siteConfig.contact.email }}
      sidebarFooter={
        <div className="rounded-sm bg-white/[0.06] px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-white">{company}</p>
          <p className="text-xs text-white/55">Partner {code}</p>
          <a href={`mailto:${siteConfig.contact.email}`} className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-white/75 hover:text-white">
            <Mail className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{siteConfig.contact.email}</span>
          </a>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
