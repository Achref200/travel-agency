"use client";

import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Right-side panel for quick views and quick actions: open a record, act on
 * it, close — without leaving the list. Built on Radix Dialog (focus trap,
 * Escape, scroll lock, aria). Slides in from the inline-end edge (left in
 * Arabic) and full-width on phones.
 */
export function Sheet({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  width = "md",
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: "md" | "lg";
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          className={cn(
            "sheet-panel fixed inset-y-0 end-0 z-50 flex w-full flex-col bg-surface shadow-card focus:outline-none",
            width === "md" ? "sm:max-w-md" : "sm:max-w-xl",
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-line-soft px-6 py-5">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-lg font-semibold text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-sm text-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">Details</Dialog.Description>
              )}
            </div>
            <Dialog.Close className="-m-1 rounded-sm p-1.5 text-muted hover:bg-soft hover:text-ink" aria-label="Close">
              <X className="size-5" />
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line-soft px-6 py-4">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
