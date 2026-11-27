import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { peekUserToken } from "@/server/auth/tokens";
import { setPasswordAction } from "../../actions";

export const metadata: Metadata = { title: "Choose your password" };
export const dynamic = "force-dynamic";

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = await peekUserToken(token);

  if (!row) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">This link no longer works</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Password links work once and expire. If you already chose a password, sign in. Otherwise request a fresh link.
        </p>
        <div className="mt-8 flex flex-col gap-2">
          <Link href="/partner/forgot-password" className="inline-flex h-11 items-center justify-center rounded-lg bg-ink text-sm font-medium text-canvas hover:bg-sea">
            Request a new link
          </Link>
          <Link href="/partner/login" className="inline-flex h-11 items-center justify-center rounded-lg text-sm text-muted hover:text-ink">
            Sign in
          </Link>
        </div>
      </>
    );
  }

  const firstTime = row.purpose === "SET_PASSWORD";
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{firstTime ? "Activate your partner account" : "Choose a new password"}</h1>
      <p className="mt-2 text-sm text-muted">
        {firstTime ? `Welcome, ${row.user.name}. ` : ""}You will sign in as <span className="font-medium text-ink">{row.user.email}</span>.
      </p>
      <ActionForm action={setPasswordAction} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="username" value={row.user.email} autoComplete="username" />
        <Field label="Password" name="password" hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers. A short sentence works well.`}>
          <input name="password" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required autoFocus className="input" />
        </Field>
        <Field label="Repeat password" name="confirm">
          <input name="confirm" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required className="input" />
        </Field>
        <SubmitButton className="h-11 w-full" pendingLabel="Saving">
          {firstTime ? "Activate and sign in" : "Save and sign in"}
        </SubmitButton>
      </ActionForm>
    </>
  );
}
