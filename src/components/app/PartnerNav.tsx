"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BookOpenCheck, Building2, LayoutDashboard, LogOut, Menu, ReceiptText, UserRound, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/partner", label: "Overview", Icon: LayoutDashboard },
  { href: "/partner/catalog", label: "Book", Icon: Building2 },
  { href: "/partner/bookings", label: "Reservations", Icon: BookOpenCheck },
  { href: "/partner/statement", label: "Statement", Icon: ReceiptText },
  { href: "/partner/profile", label: "Profile", Icon: UserRound },
];

export function PartnerNav({
  company,
  code,
  unread,
  signOut,
}: {
  company: string;
  code: string;
  unread: number;
  signOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the drawer on navigation
    setOpen(false);
  }, [pathname]);

  const active = (href: string) => (href === "/partner" ? pathname === href : pathname.startsWith(href));

  const brand = (
    <Link href="/partner" className="block leading-tight">
      <span className="text-[1.05rem] font-semibold text-canvas">
        {siteConfig.name}
        <span className="text-gold">.</span>
      </span>
      <span className="block text-xs text-canvas/55">Partner space</span>
    </Link>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between bg-sea px-4 md:hidden">
        {brand}
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="inline-flex size-10 items-center justify-center rounded-lg text-canvas hover:bg-canvas/10">
          <Menu className="size-5" />
        </button>
      </div>
      <div className={cn("fixed inset-0 z-40 bg-ink/50 md:hidden", open ? "block" : "hidden")} onClick={() => setOpen(false)} aria-hidden />

      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex w-64 flex-col bg-sea text-canvas transition-transform duration-200 md:sticky md:top-0 md:h-dvh md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-start justify-between gap-2 px-5 pb-6 pt-6">
          {brand}
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-md p-1 text-canvas/60 hover:text-canvas md:hidden">
            <X className="size-5" />
          </button>
        </div>

        <div className="mx-4 mb-4 rounded-lg bg-canvas/[0.06] px-3 py-2.5">
          <p className="truncate text-sm font-medium">{company}</p>
          <p className="text-xs text-canvas/55">Partner {code}</p>
        </div>

        <nav className="flex-1 space-y-0.5 px-3" aria-label="Partner navigation">
          {NAV.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active(href) ? "bg-canvas text-sea" : "text-canvas/75 hover:bg-canvas/[0.08] hover:text-canvas",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          ))}
          <Link
            href="/partner/notifications"
            aria-current={active("/partner/notifications") ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              active("/partner/notifications") ? "bg-canvas text-sea" : "text-canvas/75 hover:bg-canvas/[0.08] hover:text-canvas",
            )}
          >
            <Bell className="size-4" aria-hidden />
            Notifications
            {unread > 0 && (
              <span className="ms-auto rounded-full bg-gold px-1.5 text-xs font-semibold text-sea tabular-nums" aria-label={`${unread} unread`}>
                {unread}
              </span>
            )}
          </Link>
        </nav>

        <div className="border-t border-canvas/10 p-3">
          <p className="px-3 pb-2 text-xs text-canvas/55">
            Need help? {siteConfig.contact.phone}
          </p>
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-canvas/75 hover:bg-canvas/[0.08] hover:text-canvas">
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
