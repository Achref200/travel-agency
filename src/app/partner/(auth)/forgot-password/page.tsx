import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { forgotPasswordAction } from "../../actions";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm text-muted">We will email you a link to choose a new password. The link works once and expires after an hour.</p>
      <ActionForm action={forgotPasswordAction} className="mt-8 space-y-4" resetOnSuccess>
        <Field label="Email" name="email">
          <input name="email" type="email" autoComplete="username" required autoFocus className="input" />
        </Field>
        <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Sending">
          Email me a reset link
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-sm">
        <Link href="/partner/login" className="text-muted underline-offset-4 hover:text-ink hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
