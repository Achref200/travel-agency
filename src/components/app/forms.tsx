"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { unstable_rethrow } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonStyles, type ButtonVariant } from "./ui";
import { useFormValidity } from "./use-form-validity";
import { announce, NETWORK_ERROR } from "./feedback";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

type Action = (state: ActionResult | null, form: FormData) => Promise<ActionResult>;

type FormState = { fieldErrors: Record<string, string>; canSubmit: boolean; pending: boolean };
const FormContext = createContext<FormState>({ fieldErrors: {}, canSubmit: true, pending: false });

/**
 * The one form wrapper used across the partner space and back office.
 *
 * - Submit stays disabled until the browser reports the form valid and the
 *   caller's extra `ready` condition holds; it shows a spinner while pending.
 * - Results are announced by the global notifier as soon as the server
 *   answers (see feedback.ts), so they show even when success removes this
 *   form from the page; server field errors mark their fields.
 * - A dropped connection or crashed request becomes a clear error instead of
 *   an unhandled exception (redirects and other Next.js control flow pass).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
  onResult,
  quiet,
  ready = true,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  /** Receives every outcome (success or failure), e.g. to show a result overlay. */
  onResult?: (result: ActionResult) => void;
  /** Skip the toast: the caller presents the outcome itself (onResult). */
  quiet?: boolean;
  /** Extra condition for enabling submit (e.g. "a valid price was quoted"). */
  ready?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const valid = useFormValidity(ref);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(async (prev, form) => {
    let result: ActionResult;
    try {
      result = await action(prev, form);
    } catch (error) {
      unstable_rethrow(error);
      result = { ok: false, error: NETWORK_ERROR };
    }
    if (!quiet) announce(result);
    onResultRef.current?.(result);
    return result;
  }, null);

  // Local follow-up only (the announcement already happened above).
  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.();
    // Only react to a new result object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <FormContext.Provider value={{ fieldErrors: state && !state.ok ? state.fieldErrors ?? {} : {}, canSubmit: valid && ready, pending }}>
      <form ref={ref} action={formAction} onSubmit={(e) => submitKeepingValues(e, formAction)} className={className}>
        {children}
      </form>
    </FormContext.Provider>
  );
}

/**
 * React resets a form after its `action` runs, even when the action failed,
 * so a person who hit an error would lose everything they typed. Dispatching
 * the action ourselves keeps the values; `action` stays on the element as the
 * no-JavaScript fallback. Fields are reset on success only when asked
 * (`resetOnSuccess`).
 */
export function submitKeepingValues(event: FormEvent<HTMLFormElement>, dispatch: (form: FormData) => void) {
  event.preventDefault();
  const submitter = (event.nativeEvent as SubmitEvent).submitter;
  const data = new FormData(event.currentTarget, submitter);
  startTransition(() => dispatch(data));
}

export function Field({
  label,
  name,
  hint,
  children,
  className,
  optional,
}: {
  label: string;
  name: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  const error = useContext(FormContext).fieldErrors[name];
  return (
    <label className={cn("block", className)} data-invalid={error ? "" : undefined}>
      <span className="mb-2 block text-sm font-semibold text-ink">
        {label}
        {optional && <span className="ms-1 font-normal text-muted">(optional)</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-danger" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

/**
 * Submit button with the four states every form needs: disabled until the
 * form is complete, idle, pending (spinner + label), and disabled while
 * pending so a double click cannot submit twice.
 */
export function SubmitButton({
  children,
  variant = "primary",
  className,
  pendingLabel,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
  pendingLabel?: string;
}) {
  const status = useFormStatus();
  const { canSubmit, pending: actionPending } = useContext(FormContext);
  const pending = status.pending || actionPending;
  return (
    <button
      type="submit"
      disabled={pending || !canSubmit}
      aria-busy={pending}
      className={cn(buttonStyles[variant], className)}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
