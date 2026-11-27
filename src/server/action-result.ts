import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { DomainError } from "@/server/db";
import { ForbiddenError } from "@/server/auth/permissions";

/** What every server action returns to its form. */
export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Run a server action body and turn expected failures into a result the UI
 * can show. Redirects and other Next.js control flow are re-thrown untouched;
 * unexpected errors are logged and reported without leaking internals.
 */
export async function runAction(body: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const message = await body();
    return { ok: true, ...(message ? { message } : {}) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof DomainError) return { ok: false, error: error.message };
    if (error instanceof ForbiddenError) return { ok: false, error: "You do not have access to this action." };
    if (error instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of error.issues) {
        const key = issue.path.join(".") || "form";
        fieldErrors[key] ??= issue.message;
      }
      return { ok: false, error: "Check the highlighted fields.", fieldErrors };
    }
    console.error("[action_failed]", error);
    return { ok: false, error: "Something went wrong on our side. Try again in a moment." };
  }
}

export function formText(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}
