import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/app/ui";
import { currentSignIn } from "@/server/auth/session";
import { safeNext } from "@/lib/safe-next";
import { cancelSignInAction } from "../../actions";
import { WaitingPoller } from "./WaitingPoller";

export const metadata: Metadata = { title: "Waiting for approval" };
export const dynamic = "force-dynamic";

const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

const ENDED: Record<string, { title: string; text: string }> = {
  denied: { title: "Sign-in refused", text: "Marwen Travel did not approve this sign-in. If it was you, contact Marwen Travel by email before trying again." },
  expired: { title: "Request expired", text: "No one answered within 15 minutes, or your session ended for the day. Sign in again to send a new request." },
  revoked: { title: "Signed out", text: "This sign-in was ended. Sign in again to send a new request." },
};

export default async function WaitingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const signIn = await currentSignIn();
  if (!signIn) redirect("/partner/login");
  if (signIn.state === "active") redirect(next);

  const ended = ENDED[signIn.state];
  return (
    <>
      {ended ? (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">{ended.title}</h1>
          <p className="mt-2 text-sm text-muted">{ended.text}</p>
        </>
      ) : (
        <>
          <WaitingPoller next={next} />
          <h1 className="text-2xl font-semibold tracking-tight">Waiting for Marwen Travel</h1>
          <p className="mt-2 text-sm text-muted">
            For your security, every sign-in to the partner space is approved by Marwen Travel. Keep this page open: it continues by itself once the request is approved.
          </p>
          <p className="mt-6 flex items-center gap-2 text-sm" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Waiting for approval. The request expires 15 minutes after it was sent.
          </p>
        </>
      )}

      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-sm border border-line p-4 text-sm">
        <dt className="text-muted">Account</dt>
        <dd className="break-all">{signIn.email}</dd>
        <dt className="text-muted">Requested at</dt>
        <dd>{TIME.format(signIn.requestedAt)} (Tunis time)</dd>
        <dt className="text-muted">IP address</dt>
        <dd dir="ltr">{signIn.ip ?? "Unknown"}</dd>
        <dt className="text-muted">Browser</dt>
        <dd className="line-clamp-2 break-all text-muted">{signIn.userAgent ?? "Unknown"}</dd>
      </dl>

      <form action={cancelSignInAction} className="mt-6">
        <button type="submit" className={`${ended ? buttonStyles.primaryLg : buttonStyles.secondary} w-full`}>
          {ended ? "Back to sign in" : "Cancel this request"}
        </button>
      </form>
    </>
  );
}
