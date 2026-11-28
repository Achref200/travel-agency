"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu as MenuIcon } from "lucide-react";
import { Menu, MenuItem, MenuLabel, MenuLink, MenuSeparator } from "@/components/app/Menu";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";
import { NotificationsBell } from "./NotificationsBell";
import { Sidebar, type NavSection } from "./Sidebar";

export type ShellUser = { name: string; email: string; roleLabel: string };

/**
 * Layout frame of both signed-in spaces: sidebar + app bar (search,
 * notifications, profile menu) + content. Sign-out lives in the profile
 * menu, where people look for it.
 */
export function AppShell({
  tone,
  brand,
  sections,
  storageKey,
  user,
  profileLinks,
  notificationsHref,
  loginPath,
  searchPlaceholder,
  sidebarFooter,
  children,
}: {
  tone: "light" | "navy";
  brand: ReactNode;
  sections: NavSection[];
  storageKey: string;
  user: ShellUser;
  profileLinks: { href: string; label: string }[];
  notificationsHref: string;
  loginPath: string;
  searchPlaceholder: string;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.replace(loginPath);
    router.refresh();
  };

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar
        brand={brand}
        sections={sections}
        tone={tone}
        storageKey={storageKey}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        footer={sidebarFooter}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line-soft bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-soft md:hidden"
            aria-label="Open menu"
            aria-expanded={mobileOpen}
          >
            <MenuIcon className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <CommandPalette placeholder={searchPlaceholder} />
          </div>
          <NotificationsBell allHref={notificationsHref} />
          <Menu
            label="Account"
            trigger={
              <button type="button" className="flex items-center gap-2 rounded-full p-0.5 hover:bg-soft" aria-label="Account menu">
                <span className={cn("flex size-9 items-center justify-center rounded-full text-sm font-semibold", tone === "navy" ? "bg-sea text-white" : "bg-brand text-white")}>
                  {initials || "?"}
                </span>
              </button>
            }
          >
            <MenuLabel>
              <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
              <span className="block truncate font-normal">{user.email}</span>
              <span className="mt-1 inline-block rounded-full bg-strong px-2 py-0.5 text-[0.7rem] font-semibold text-ink">{user.roleLabel}</span>
            </MenuLabel>
            <MenuSeparator />
            {profileLinks.map((l) => (
              <MenuLink key={l.href} href={l.href}>
                {l.label}
              </MenuLink>
            ))}
            <MenuSeparator />
            <MenuItem onSelect={signOut} danger>
              <LogOut className="size-4" aria-hidden /> Sign out
            </MenuItem>
          </Menu>
        </header>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
