"use client";

import { toast } from "sonner";

/**
 * The single notifier for action results, across the partner space and back
 * office. It is called the moment the server answers — not from the form's
 * render — because a successful action often removes its own form from the
 * page (confirming a reservation removes the "Confirm" button). Toasts live
 * in the global <Toaster>, so they survive that unmount.
 *
 * Wording rules: success says what happened ("Reservation confirmed…");
 * failure says what went wrong and what to do next. Never a code, never blame.
 */
export type Feedback = { ok: true; message?: string } | { ok: false; error: string };

export const NETWORK_ERROR = "We could not reach the server. Check your connection and try again — nothing was saved.";

export function announce(result: Feedback): void {
  if (result.ok) {
    if (result.message) toast.success(result.message, { duration: 6000 });
  } else {
    // Errors stay until dismissed: a simple user must not miss them.
    toast.error(result.error, { duration: Infinity });
  }
}
