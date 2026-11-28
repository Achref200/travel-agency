import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Building2, Headset, ReceiptText, ShieldCheck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { PARTNER_SIGN_IN } from "@/config/nav";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { ApplyForm } from "./ApplyForm";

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

export default async function PartnersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Partners");

  return (
    <>
      <section className="border-b border-line-soft">
        <div className="shell py-12 md:py-16">
          <h1 className="max-w-3xl text-[2.25rem] font-bold leading-[1.1] tracking-tight sm:text-5xl">{t("title")}</h1>
          <p className="mt-4 max-w-2xl text-lg text-body">{t("subtitle")}</p>
          <p className="mt-6 text-sm text-muted">
            {t("already")}{" "}
            <a href={PARTNER_SIGN_IN} className="font-semibold text-ink underline underline-offset-4">
              {(await getTranslations("Nav"))("signIn")}
            </a>
          </p>
        </div>
      </section>

      <section className="shell py-14 md:py-16">
        <h2 className="text-[1.75rem] font-bold">{t("benefits.title")}</h2>
        <ul className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {BENEFITS.map(({ key, Icon }) => (
            <li key={key} className="flex gap-4">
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

      <section id="apply" className="shell scroll-mt-24 py-14 md:py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-[1.75rem] font-bold">{t("form.title")}</h2>
          <p className="mt-2 text-base text-muted">{t("form.intro")}</p>
          <div className="mt-8">
            <ApplyForm />
          </div>
        </div>
      </section>
    </>
  );
}
