"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Languages, LogOut, Menu as MenuIcon, SunMoon } from "lucide-react";
import { toast } from "sonner";
import { Menu, MenuChoice, MenuItem, MenuLabel, MenuLink, MenuSeparator, MenuSub } from "@/components/app/Menu";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";
import { NotificationsBell } from "./NotificationsBell";
import { Sidebar, type NavSection } from "./Sidebar";
import { BottomNav, type BottomNavItem } from "./BottomNav";
import { ProfileSheet } from "./ProfileSheet";
import Link from "next/link";
import { BrandDisc } from "@/components/app/BrandMark";

export type PanelTheme = "LIGHT" | "DARK" | "SYSTEM";
export type ShellUser = { name: string; email: string; roleLabel: string; theme: PanelTheme; locale: string };

const THEMES: { value: PanelTheme; label: string }[] = [
  { value: "LIGHT", label: "Light" },
  { value: "DARK", label: "Dark" },
  { value: "SYSTEM", label: "Same as device" },
];
// Language names in their own language, so anyone can find theirs.
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "tr", label: "Türkçe" },
  { value: "ar", label: "العربية" },
];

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
  bottomNav,
  moreFooter,
  supportContact,
  homeHref,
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
  /** Phone tab bar (main destinations). Sections it does not reach go under its "More" tab, which replaces the drawer on phones. */
  bottomNav?: BottomNavItem[];
  /** Extra row at the end of the phone "More" sheet. */
  moreFooter?: ReactNode;
  /** Desk contact (email) shown in the phone account sheet (the desktop sidebar shows it in its footer). */
  supportContact?: { label: string; href: string; display: string };
  /** Home of the space: the logo in the phone app bar leads there. */
  homeHref?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<PanelTheme>(user.theme);
  const [locale, setLocale] = useState(user.locale);

  // Portalled menus, sheets and dialogs live under <body>: put the theme on
  // <html> too, and take it off when leaving the panels for the public site.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.panelTheme = theme.toLowerCase();
    return () => {
      delete root.dataset.panelTheme;
    };
  }, [theme]);

  const savePreference = async (change: { theme?: PanelTheme; locale?: string }, undo: () => void, done: string) => {
    const res = await fetch("/api/me/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    }).catch(() => null);
    if (!res?.ok) {
      undo();
      toast.error("Your choice could not be saved. Check the connection and try again.");
      return;
    }
    toast.success(done);
  };
  const chooseTheme = (next: PanelTheme) => {
    if (next === theme) return;
    const previous = theme;
    setTheme(next);
    void savePreference({ theme: next }, () => setTheme(previous), "Appearance saved");
  };
  const chooseLocale = (next: string) => {
    if (next === locale) return;
    const previous = locale;
    setLocale(next);
    void savePreference(
      { locale: next },
      () => setLocale(previous),
      next === "en" ? "Language saved" : "Language saved. The panel will switch once its translation is published.",
    );
  };
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const avatarClass = tone === "navy" ? "bg-sea text-white" : "bg-brand text-white";

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.replace(loginPath);
    router.refresh();
  };

  return (
    <div data-panel-theme={theme.toLowerCase()} className="min-h-dvh bg-canvas pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-ink md:flex">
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
            className={cn("size-10 items-center justify-center rounded-full text-ink hover:bg-soft", bottomNav ? "hidden" : "inline-flex md:hidden")}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
          >
            <MenuIcon className="size-5" />
          </button>
          {bottomNav && homeHref && (
            <Link href={homeHref} aria-label="Home" className="-ms-0.5 rounded-full md:hidden">
              <BrandDisc className="size-9" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <CommandPalette placeholder={searchPlaceholder} />
          </div>
          <NotificationsBell allHref={notificationsHref} />
          {/* Phones: the account as a bottom sheet. Desktop: the dropdown below. */}
          <ProfileSheet
            user={user}
            initials={initials}
            avatarClass={avatarClass}
            theme={theme}
            locale={locale}
            onTheme={chooseTheme}
            onLocale={chooseLocale}
            links={profileLinks}
            notificationsHref={notificationsHref}
            supportContact={supportContact}
            onSignOut={signOut}
          />
          <div className="hidden md:block">
          <Menu
            label="Account"
            trigger={
              <button type="button" className="flex items-center gap-2 rounded-full p-0.5 hover:bg-soft" aria-label="Account menu">
                <span className={cn("flex size-9 items-center justify-center rounded-full text-sm font-semibold", avatarClass)}>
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
            <MenuLink href={notificationsHref}>
              <BellRing className="size-4 text-muted" aria-hidden /> Notification settings
            </MenuLink>
            <MenuSeparator />
            <MenuSub label="Appearance" icon={<SunMoon className="size-4 text-muted" aria-hidden />}>
              {THEMES.map((t) => (
                <MenuChoice key={t.value} checked={theme === t.value} onSelect={() => chooseTheme(t.value)}>
                  {t.label}
                </MenuChoice>
              ))}
            </MenuSub>
            <MenuSub label="Language" icon={<Languages className="size-4 text-muted" aria-hidden />}>
              {LANGUAGES.map((l) => (
                <MenuChoice key={l.value} checked={locale === l.value} onSelect={() => chooseLocale(l.value)}>
                  <span lang={l.value} dir={l.value === "ar" ? "rtl" : "ltr"}>
                    {l.label}
                  </span>
                </MenuChoice>
              ))}
              <p className="max-w-52 px-2.5 pb-1.5 pt-2 text-xs leading-snug text-muted">Panel translations are on the way. Your choice is saved and applied when they are published.</p>
            </MenuSub>
            <MenuSeparator />
            <MenuItem onSelect={signOut} danger>
              <LogOut className="size-4" aria-hidden /> Sign out
            </MenuItem>
          </Menu>
          </div>
        </header>
        <main className={cn("min-w-0 flex-1 px-4 py-6 sm:px-6 md:py-8 lg:px-10", bottomNav && "pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8")}>{children}</main>
        {bottomNav && <BottomNav items={bottomNav} sections={sections} moreFooter={moreFooter} />}
      </div>
    </div>
  );
}
