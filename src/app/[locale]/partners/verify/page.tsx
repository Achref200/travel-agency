import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { confirmEmailAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Result = "verified" | "already" | "invalid";

/**
 * Two states: with a token, a button that confirms (see confirmEmailAction for
 * why it is not automatic); after confirming, the outcome.
 */
export default async function VerifyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; result?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { token, result } = await searchParams;
  const t = await getTranslations("Verify");

  const outcome = (["verified", "already", "invalid"] as const).find((r) => r === result) as Result | undefined;

  return (
    <section className="shell flex min-h-[60vh] items-center py-16">
      <div className="mx-auto w-full max-w-md text-center">
        {outcome ? (
          <>
            {outcome === "invalid" ? (
              <CircleAlert className="mx-auto size-10 text-danger" aria-hidden />
            ) : (
              <CircleCheck className="mx-auto size-10 text-success" aria-hidden />
            )}
            <h1 className="mt-4 text-2xl font-bold">{t(`${outcome}.title`)}</h1>
            <p className="mt-2 text-body">{t(`${outcome}.body`)}</p>
            <Link href="/partners" className="mt-8 inline-flex h-12 items-center justify-center rounded-sm border border-ink px-6 font-medium hover:bg-soft">
              {t("back")}
            </Link>
          </>
        ) : token ? (
          <>
            <h1 className="text-2xl font-bold">{t("confirm.title")}</h1>
            <p className="mt-2 text-body">{t("confirm.body")}</p>
            <form action={confirmEmailAction} className="mt-8">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className="inline-flex h-12 w-full items-center justify-center rounded-sm bg-brand px-6 text-base font-medium text-white hover:bg-brand-hover">
                {t("confirm.button")}
              </button>
            </form>
          </>
        ) : (
          <>
            <CircleAlert className="mx-auto size-10 text-danger" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold">{t("invalid.title")}</h1>
            <p className="mt-2 text-body">{t("invalid.body")}</p>
          </>
        )}
      </div>
    </section>
  );
}
