"use client";

import Link from "next/link";
import { Dialog } from "radix-ui";
import { BellRing, ChevronRight, LogOut, Monitor, Moon, Phone, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PanelTheme } from "./AppShell";

const THEME_OPTIONS: { value: PanelTheme; label: string; Icon: typeof Sun }[] = [
  { value: "LIGHT", label: "Light", Icon: Sun },
  { value: "DARK", label: "Dark", Icon: Moon },
  { value: "SYSTEM", label: "Auto", Icon: Monitor },
];
const LANGUAGE_OPTIONS = [
  { value: "en", label: "EN", name: "English" },
  { value: "fr", label: "FR", name: "Français" },
  { value: "tr", label: "TR", name: "Türkçe" },
  { value: "ar", label: "AR", name: "العربية" },
];

/**
 * The account on phones: a bottom sheet laid out like iOS Settings — who you
 * are, appearance and language as large segmented controls, your pages, then
 * Sign out on its own. Desktop keeps the compact dropdown in the app bar.
 */
export function ProfileSheet({
  user,
  initials,
  avatarClass,
  theme,
  locale,
  onTheme,
  onLocale,
  links,
  notificationsHref,
  supportContact,
  onSignOut,
}: {
  user: { name: string; email: string; roleLabel: string };
  initials: string;
  avatarClass: string;
  theme: PanelTheme;
  locale: string;
  onTheme: (t: PanelTheme) => void;
  onLocale: (l: string) => void;
  links: { href: string; label: string }[];
  notificationsHref: string;
  supportContact?: { label: string; href: string; display: string };
  onSignOut: () => void;
}) {
  const segment = (active: boolean) =>
    cn("flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[0.6rem] text-sm font-medium transition-colors", active ? "bg-surface text-ink shadow-card" : "text-muted active:bg-line-soft");

  return (
    <Dialog.Root>
      <Dialog.Trigger className="rounded-full p-0.5 active:bg-soft md:hidden" aria-label="Account">
        <span className={cn("flex size-9 items-center justify-center rounded-full text-sm font-semibold", avatarClass)}>{initials || "?"}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="dialog-sheet fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-[1.25rem] bg-canvas px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 shadow-card focus:outline-none">
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-line-strong" />

          <div className="mt-4 flex items-center gap-4 px-1">
            <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold", avatarClass)}>{initials || "?"}</span>
            <div className="min-w-0">
              <Dialog.Title className="truncate text-lg font-semibold text-ink">{user.name}</Dialog.Title>
              <Dialog.Description className="truncate text-sm text-muted">{user.email}</Dialog.Description>
              <span className="mt-1 inline-block max-w-full truncate rounded-full bg-strong px-2.5 py-0.5 text-xs font-semibold text-ink">{user.roleLabel}</span>
            </div>
          </div>

          <p className="mb-2 mt-6 px-1 text-sm font-medium text-muted">Appearance</p>
          <div role="radiogroup" aria-label="Appearance" className="flex gap-1 rounded-xl bg-soft p-1">
            {THEME_OPTIONS.map(({ value, label, Icon }) => (
              <button key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => onTheme(value)} className={segment(theme === value)}>
                <Icon className="size-4" aria-hidden /> {label}
              </button>
            ))}
          </div>

          <p className="mb-2 mt-5 px-1 text-sm font-medium text-muted">Language</p>
          <div role="radiogroup" aria-label="Language" className="flex gap-1 rounded-xl bg-soft p-1">
            {LANGUAGE_OPTIONS.map((l) => (
              <button key={l.value} type="button" role="radio" aria-checked={locale === l.value} aria-label={l.name} onClick={() => onLocale(l.value)} className={segment(locale === l.value)}>
                {l.label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-xs leading-snug text-muted">Panel translations are on the way. Your choice is saved and applied when they are published.</p>

          <ul className="mt-6 divide-y divide-line-soft overflow-hidden rounded-xl bg-soft">
            {links.map((l) => (
              <li key={l.href}>
                <Dialog.Close asChild>
                  <Link href={l.href} className="flex items-center justify-between gap-3 px-4 py-3.5 text-base text-ink active:bg-line-soft">
                    {l.label}
                    <ChevronRight className="size-4 text-muted rtl:rotate-180" aria-hidden />
                  </Link>
                </Dialog.Close>
              </li>
            ))}
            <li>
              <Dialog.Close asChild>
                <Link href={notificationsHref} className="flex items-center justify-between gap-3 px-4 py-3.5 text-base text-ink active:bg-line-soft">
                  <span className="flex items-center gap-2.5">
                    <BellRing className="size-4 text-muted" aria-hidden /> Notification settings
                  </span>
                  <ChevronRight className="size-4 text-muted rtl:rotate-180" aria-hidden />
                </Link>
              </Dialog.Close>
            </li>
            {supportContact && (
              <li>
                <a href={supportContact.href} className="flex items-center justify-between gap-3 px-4 py-3.5 text-base text-ink active:bg-line-soft">
                  <span className="flex items-center gap-2.5">
                    <Phone className="size-4 text-muted" aria-hidden /> {supportContact.label}
                  </span>
                  <span className="text-sm text-muted" dir="ltr">
                    {supportContact.display}
                  </span>
                </a>
              </li>
            )}
          </ul>

          <button type="button" onClick={onSignOut} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-soft text-base font-semibold text-danger active:bg-line-soft">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
