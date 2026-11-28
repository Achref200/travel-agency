import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Building2, Check, Headset, ReceiptText, ShieldCheck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { PARTNER_SIGN_IN } from "@/config/nav";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { ApplyForm } from "./ApplyForm";
import { Credentials } from "@/components/sections/Credentials";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Partners.meta" });
  return pageMetadata({ locale, path: "/partners", title: t("title"), description: t("description") });
}

const BENEFITS = [
  { key: "rates", Icon: Building2 },
  { key: "balance", Icon: ReceiptText },
  { key: "vouchers", Icon: ShieldCheck },
  { key: "team", Icon: Headset },
] as const;

/**
 * The page has one job: get a complete application. The form therefore sits
 * in the first screen, beside a three-line summary; the detailed reasons and
 * the process come after, for those who want them before applying.
 */
export default async function PartnersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Partners");
  const nav = await getTranslations("Nav");

  return (
    <>
      <section className="border-b border-line-soft bg-soft">
        {/*
          Phone order: title → form → highlights (the form is the point of the page).
          Desktop: title and highlights on the left, the form beside them.
        */}
        <div className="shell grid gap-8 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-0">
          <div className="hero-rise lg:col-start-1 lg:row-start-1 lg:pt-6">
            <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-tight sm:text-5xl">{t("title")}</h1>
            <p className="mt-4 max-w-xl text-lg text-body">{t("subtitle")}</p>
          </div>

          <div id="apply" className="scroll-mt-24 rounded-md border border-line bg-surface p-6 shadow-card sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <ApplyForm />
          </div>

          <div className="lg:col-start-1 lg:row-start-2 lg:pt-8">
            <ul className="space-y-3">
              {(t.raw("highlights") as string[]).map((line) => (
                <li key={line} className="flex items-start gap-3 text-base text-ink">
                  <Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted">
              {t("already")}{" "}
              <a href={PARTNER_SIGN_IN} className="font-semibold text-ink underline underline-offset-4">
                {nav("signIn")}
              </a>
            </p>
          </div>
        </div>
      </section>

      <section className="shell py-14 md:py-16">
        <h2 className="text-[1.75rem] font-bold">{t("benefits.title")}</h2>
        <Credentials className="mt-3" />
        <ul className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {BENEFITS.map(({ key, Icon }) => (
            <li key={key} className="reveal flex gap-4">
              <Icon className="mt-0.5 size-6 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
              <div>
                <h3 className="text-base font-semibold">{t(`benefits.${key}.title`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-body">{t(`benefits.${key}.body`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <HowItWorks />
    </>
  );
}
