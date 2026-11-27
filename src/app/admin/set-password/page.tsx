import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { siteConfig } from "@/config/site";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { isBackOffice } from "@/server/auth/permissions";
import { peekUserToken } from "@/server/auth/tokens";
import { setTeamPasswordAction } from "../account-actions";

export const metadata: Metadata = { title: "Set your password" };
export const dynamic = "force-dynamic";

export default async function TeamSetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = await peekUserToken(token);
  const valid = row && isBackOffice(row.user.role);

  return (
    <div className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-sm">
        <p className="mb-8 text-xl font-bold">
          {siteConfig.name}
          <span className="text-gold">.</span> <span className="text-base font-normal text-muted">Back office</span>
        </p>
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
                <input name="password" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required autoFocus className="input" />
              </Field>
              <Field label="Repeat password" name="confirm">
                <input name="confirm" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required className="input" />
              </Field>
              <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Saving">
                Save and open the back office
              </SubmitButton>
            </ActionForm>
          </>
        )}
      </div>
    </div>
  );
}
