"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Small dropdown for quick actions (row "…" menus, the profile menu).
 * Radix handles keyboard navigation, typeahead, focus return and collision.
 */
export function Menu({ trigger, children, align = "end", label }: { trigger: ReactNode; children: ReactNode; align?: "start" | "end"; label?: string }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild aria-label={label}>
        {trigger}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="menu-pop z-50 min-w-52 rounded-md border border-line bg-surface p-1.5 shadow-card"
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const item =
  "flex w-full cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-soft data-[disabled]:pointer-events-none data-[disabled]:opacity-40";

export function MenuItem({ children, onSelect, danger, disabled }: { children: ReactNode; onSelect?: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <DropdownMenu.Item disabled={disabled} onSelect={onSelect} className={cn(item, danger && "text-danger data-[highlighted]:bg-danger/5")}>
      {children}
    </DropdownMenu.Item>
  );
}

export function MenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <DropdownMenu.Item asChild className={item}>
      <Link href={href}>{children}</Link>
    </DropdownMenu.Item>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownMenu.Label className="px-2.5 pb-1 pt-2 text-xs font-semibold text-muted">{children}</DropdownMenu.Label>;
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1.5 h-px bg-line-soft" />;
}

/** A nested menu (e.g. Appearance → Light / Dark / Device). */
export function MenuSub({ label, icon, children }: { label: ReactNode; icon?: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger className={cn(item, "data-[state=open]:bg-soft")}>
        {icon}
        <span className="flex-1">{label}</span>
        <span aria-hidden className="text-muted rtl:rotate-180">›</span>
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent sideOffset={6} className="menu-pop z-50 min-w-48 rounded-md border border-line bg-surface p-1.5 shadow-card">
          {children}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

/** A choice in a set (theme, language): the current one carries a check. */
export function MenuChoice({ children, checked, onSelect }: { children: ReactNode; checked: boolean; onSelect: () => void }) {
  return (
    <DropdownMenu.Item onSelect={onSelect} className={item} aria-checked={checked} role="menuitemradio">
      <span aria-hidden className={cn("inline-flex size-4 items-center justify-center text-brand", !checked && "invisible")}>
        ✓
      </span>
      {children}
    </DropdownMenu.Item>
  );
}
