import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { isBackOffice } from "@/server/auth/permissions";
import { peekUserToken } from "@/server/auth/tokens";
import { setTeamPasswordAction } from "../account-actions";
import { PasswordInput } from "@/components/app/PasswordInput";
import { AuthFrame } from "@/components/app/AuthFrame";

export const metadata: Metadata = { title: "Set your password" };
export const dynamic = "force-dynamic";

export default async function TeamSetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = await peekUserToken(token);
  const valid = row && isBackOffice(row.user.role);

  return (
    <AuthFrame
      space="Back office"
      headline="Every reservation, voucher and dinar, decided in one place."
      text="Approve partner requests, verify vouchers on arrival and keep each partner balance exact. For the Marwen Travel team."
    >
      <div>
        {!valid ? (
          <>
            <h1 className="text-2xl font-bold">This link no longer works</h1>
            <p className="mt-3 text-sm text-muted">Password links work once and expire. Ask an administrator to send you a new invitation.</p>
            <Link href="/admin/login" className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-sm border border-ink text-base font-medium hover:bg-soft">
              Go to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Welcome, {row.user.name.split(" ")[0]}</h1>
            <p className="mt-2 text-sm text-muted">
              Choose the password for <span className="font-semibold text-ink">{row.user.email}</span>.
            </p>
            <ActionForm action={setTeamPasswordAction} className="mt-8 space-y-4">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="username" value={row.user.email} autoComplete="username" />
              <Field label="Password" name="password" hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers.`}>
                <PasswordInput name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required autoFocus />
              </Field>
              <Field label="Repeat password" name="confirm">
                <PasswordInput name="confirm" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required />
              </Field>
              <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Saving">
                Save and open the back office
              </SubmitButton>
            </ActionForm>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
