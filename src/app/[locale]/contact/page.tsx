import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { Section } from "@/components/ui/Section";
import { ContactForm } from "@/components/sections/ContactForm";
import { IstanbulClock } from "@/components/motion/IstanbulClock";
import { siteConfig, whatsappLink, telLink } from "@/config/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/contact",
    title: t("contact.title"),
    description: t("contact.description"),
  });
}

/**
 * Contact as the Istanbul desk: the live local time (the first thing a
 * foreign agency wonders about), the fastest channel first, then a short
 * form. The navy desk card is the one rich element; the rest stays quiet.
 */
export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Contact" });
  const tc = await getTranslations({ locale, namespace: "Common" });
  const { contact } = siteConfig;

  const channels = [
    { href: whatsappLink(), external: true, Icon: MessageCircle, label: tc("whatsapp"), value: contact.phone, note: t("desk.fastest") },
    { href: telLink(), external: false, Icon: Phone, label: tc("callUs"), value: contact.phone },
    { href: `mailto:${contact.email}`, external: false, Icon: Mail, label: tc("email"), value: contact.email },
  ];

  return (
    <Section className="pt-10 md:pt-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
        <div>
          <h1 className="hero-rise text-balance text-[2.5rem] font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[3.25rem] rtl:leading-[1.35] rtl:tracking-normal">{t("desk.title")}</h1>
          <p className="mt-5 max-w-lg text-pretty text-lg leading-relaxed text-body">{t("desk.subtitle")}</p>

          {/* The desk: live Istanbul time and the ways to reach it. */}
          <div className="mt-10 overflow-hidden rounded-xl bg-brand text-white shadow-[0_30px_60px_-30px_rgb(9_16_34/0.55)]">
            <div className="flex items-end justify-between gap-6 px-6 pb-6 pt-7 sm:px-8">
              <div>
                <p className="text-sm text-white/60">{t("desk.localTime")}</p>
                <IstanbulClock locale={locale} className="mt-1 block text-[3.25rem] font-bold leading-none tabular-nums tracking-tight" />
              </div>
              <p className="flex items-center gap-2 pb-1.5 text-sm font-medium text-white/85">
                <span aria-hidden className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#3ccf8e] opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-[#3ccf8e]" />
                </span>
                {t("desk.open")}
              </p>
            </div>
            <ul className="divide-y divide-white/10 border-t border-white/10">
              {channels.map(({ href, external, Icon, label, value, note }) => (
                <li key={label}>
                  <a
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-white/[0.06] sm:px-8"
                  >
                    <Icon className="size-5 shrink-0 text-gold" strokeWidth={1.6} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-white/60">
                        {label}
                        {note && <span className="ms-2 rounded-full bg-gold/15 px-2 py-0.5 text-xs font-medium text-gold">{note}</span>}
                      </span>
                      <span className="block truncate text-base font-medium" dir="ltr">
                        {value}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-white/40 transition-[color,transform] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white rtl:-scale-x-100" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <a
            href={contact.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 flex items-start gap-3 text-sm text-body transition-colors hover:text-ink"
          >
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <span>
              <span className="font-medium text-ink">{t("desk.visit")}</span> · {contact.address.line1}, {contact.address.district}, {contact.address.city}
            </span>
          </a>
        </div>

        <div className="rounded-xl border border-line bg-surface p-6 shadow-card sm:p-8 lg:mt-2">
          <h2 className="text-2xl font-semibold text-ink">{t("desk.formTitle")}</h2>
          <p className="mt-1.5 text-sm text-muted">{t("desk.formNote")}</p>
          <div className="mt-7">
            <ContactForm />
          </div>
        </div>
      </div>
    </Section>
  );
}
