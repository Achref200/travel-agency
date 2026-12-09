import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { currentSignIn, getActor, HOME_PATH, WAITING_PATH } from "@/server/auth/session";
import { signInAction } from "../../actions";
import { PasswordInput } from "@/components/app/PasswordInput";

export const metadata: Metadata = { title: "Sign in" };

export default async function PartnerLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const actor = await getActor();
  if (actor) redirect(HOME_PATH[actor.role]);
  const { next = "/partner" } = await searchParams;
  if ((await currentSignIn())?.state === "pending") redirect(`${WAITING_PATH}?next=${encodeURIComponent(next)}`);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to your partner space</h1>
      <p className="mt-2 text-sm text-muted">Use the email your partner account was approved with.</p>

      <ActionForm action={signInAction} className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email">
          <input name="email" type="email" autoComplete="username" required autoFocus className="input" />
        </Field>
        <Field label="Password" name="password">
          <PasswordInput name="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Signing in">
          Sign in
        </SubmitButton>
      </ActionForm>

      <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/partner/forgot-password" className="text-muted underline-offset-4 hover:text-ink hover:underline">
          Forgot password?
        </Link>
        <Link href="/en/partners" className="text-muted underline-offset-4 hover:text-ink hover:underline">
          Become a partner
        </Link>
      </div>
    </>
  );
}
