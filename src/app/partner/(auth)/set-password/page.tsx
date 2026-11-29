import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { buttonStyles } from "@/components/app/ui";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { peekUserToken } from "@/server/auth/tokens";
import { setPasswordAction } from "../../actions";
import { PasswordInput } from "@/components/app/PasswordInput";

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
          <Link href="/partner/forgot-password" className={`${buttonStyles.primaryLg} w-full`}>
            Request a new link
          </Link>
          <Link href="/partner/login" className={`${buttonStyles.ghost} w-full`}>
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
          <PasswordInput name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required autoFocus />
        </Field>
        <Field label="Repeat password" name="confirm">
          <PasswordInput name="confirm" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required />
        </Field>
        <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Saving">
          {firstTime ? "Activate and sign in" : "Save and sign in"}
        </SubmitButton>
      </ActionForm>
    </>
  );
}
