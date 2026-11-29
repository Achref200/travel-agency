"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActionForm, Field, SubmitButton, type ActionResult } from "./forms";
import { buttonStyles } from "./ui";

/**
 * A button that opens a confirmation dialog before running a consequential
 * server action (approve, reject, cancel, reverse…). The dialog states the
 * consequence in plain words and can collect a reason.
 */
export function ConfirmAction({
  trigger,
  triggerVariant = "secondary",
  title,
  description,
  confirmLabel,
  confirmVariant = "primary",
  action,
  hidden,
  reason,
  children,
}: {
  trigger: ReactNode;
  triggerVariant?: keyof typeof buttonStyles;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmVariant?: keyof typeof buttonStyles;
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>;
  /** Hidden inputs sent with the form. */
  hidden?: Record<string, string>;
  /** Ask for a reason; `required` blocks submission without one. */
  reason?: { label: string; required?: boolean; placeholder?: string };
  /** Extra fields rendered above the reason. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={buttonStyles[triggerVariant]}>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          className={cn(
            // Phones: bottom sheet. From 640px: centred dialog.
            "dialog-sheet fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[1.25rem] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-card focus:outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100vw-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-md sm:border sm:border-line sm:p-6",
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold text-ink">{title}</Dialog.Title>
            <Dialog.Close className="-m-1 rounded-md p-1 text-faint hover:text-ink" aria-label="Close">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <Dialog.Description asChild>
            <div className="mt-2 text-sm leading-relaxed text-muted">{description}</div>
          </Dialog.Description>

          <ActionForm action={action} onSuccess={() => setOpen(false)} className="mt-5 space-y-4">
            {Object.entries(hidden ?? {}).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            {children}
            {reason && (
              <Field label={reason.label} name="reason">
                <textarea
                  name="reason"
                  rows={3}
                  required={reason.required}
                  minLength={reason.required ? 3 : undefined}
                  maxLength={1000}
                  placeholder={reason.placeholder}
                  className="input py-2"
                />
              </Field>
            )}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
              <Dialog.Close type="button" className={buttonStyles.ghost}>
                Keep as is
              </Dialog.Close>
              <SubmitButton variant={confirmVariant}>{confirmLabel}</SubmitButton>
            </div>
          </ActionForm>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
