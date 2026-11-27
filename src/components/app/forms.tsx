"use client";

import { createContext, useActionState, useContext, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./ui";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

type Action = (state: ActionResult | null, form: FormData) => Promise<ActionResult>;

const FieldErrors = createContext<Record<string, string>>({});

/**
 * A form bound to a server action. Success and failure are announced as
 * toasts; field-level problems appear under the matching inputs. Works
 * without JavaScript too (plain form POST), just without the toast.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    } else {
      toast.error(state.error);
    }
    // Only react to a new result object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <FieldErrors.Provider value={state && !state.ok ? state.fieldErrors ?? {} : {}}>
      <form ref={ref} action={formAction} className={className} noValidate={false}>
        {children}
      </form>
    </FieldErrors.Provider>
  );
}

export function Field({
  label,
  name,
  hint,
  children,
  className,
}: {
  label: string;
  name: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const error = useContext(FieldErrors)[name];
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-danger" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-faint">{hint}</span>
      ) : null}
    </label>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className,
  pendingLabel,
}: {
  children: ReactNode;
  variant?: keyof typeof buttonStyles;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn(buttonStyles[variant], className)} aria-busy={pending}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
