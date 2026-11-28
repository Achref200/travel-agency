import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowUpRight, Building2, Headset, ReceiptText, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { siteConfig } from "@/config/site";
import { localize } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";
import { getTeam, getMilestones, getGalleryImages } from "@/lib/content";

export const dynamic = "force-dynamic";

/** Which of Marwen's gallery photographs carries the About hero (the Taksim tram). */
const HERO_PHOTO_INDEX = 1;

const PROMISES = [
  { key: "rates", Icon: Building2 },
  { key: "balance", Icon: ReceiptText },
  { key: "vouchers", Icon: ShieldCheck },
  { key: "team", Icon: Headset },
] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/about",
    title: t("about.title"),
    description: t("about.description", { siteName: siteConfig.name }),
  });
}

/**
 * About, for an agency deciding whether to trust a ground partner: who we
 * are (a scene from the city we work in), what they can count on, how long
 * we have been doing it, and the people behind it. One quiet way onward.
 */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "About" });
  const benefits = await getTranslations({ locale, namespace: "Partners.benefits" });
  const [team, milestones, gallery] = await Promise.all([getTeam(), getMilestones(), getGalleryImages()]);
  const hero = gallery[HERO_PHOTO_INDEX] ?? gallery[0];

  return (
    <>
      {/* Scene hero: the city, with the headline on the calm lower band. */}
      <section className="relative isolate flex min-h-[min(80svh,46rem)] items-end overflow-hidden bg-brand">
        {hero && (
          <Image
            src={hero.src}
            alt={localize(hero.alt, locale)}
            fill
            priority
            sizes="100vw"
            placeholder="blur"
            blurDataURL={BLUR_DATA_URL}
            className="-z-10 object-cover"
          />
        )}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-brand via-brand/55 to-brand/5" />
        <div className="shell pb-14 pt-32 md:pb-20">
          <div className="hero-rise max-w-3xl">
            <h1 className="text-balance text-[2.5rem] font-bold leading-[1.05] tracking-[-0.02em] text-white sm:text-6xl rtl:leading-[1.35] rtl:tracking-normal">{t("title")}</h1>
            <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-white/85 md:text-xl">{t("b2b.lead", { siteName: siteConfig.name })}</p>
          </div>
        </div>
      </section>

      {/* What an agency can count on — the same four promises as the partner page. */}
      <Section>
        <SectionHeading title={t("b2b.promiseTitle")} />
        <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {PROMISES.map(({ key, Icon }) => (
            <div key={key} className="reveal flex gap-5 border-t border-line pt-6">
              <Icon className="mt-1 size-5 shrink-0 text-brand" strokeWidth={1.6} aria-hidden />
              <div>
                <dt className="text-lg font-semibold text-ink">{benefits(`${key}.title`)}</dt>
                <dd className="mt-1.5 max-w-md leading-relaxed text-body">{benefits(`${key}.body`)}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Section>

      {/* Timeline: years on one line in navy, with gold marks. */}
      {milestones.length > 0 && (
        <section className="px-2 sm:px-3">
          <div className="rounded-[2rem] bg-brand py-20 text-white md:py-24">
            <div className="shell">
              <SectionHeading title={t("b2b.storyTitle")} tone="dark" />
            </div>
            <ol className="rail-track mt-12 flex snap-x snap-mandatory gap-0 overflow-x-auto px-6 pb-2 scroll-px-6 lg:px-[max(2.5rem,calc((100vw_-_80rem)/2_+_2.5rem))] lg:scroll-px-[max(2.5rem,calc((100vw_-_80rem)/2_+_2.5rem))]" aria-label={t("b2b.storyTitle")}>
              {milestones.map((m, i) => (
                <li key={m.year} className="relative w-[78%] shrink-0 snap-start pe-8 sm:w-[44%] lg:w-[22%]">
                  <span aria-hidden className={`absolute top-[0.6rem] h-px bg-white/20 ${i === milestones.length - 1 ? "start-0 w-6" : "inset-x-0"}`} />
                  <span aria-hidden className="relative block size-[1.3rem] rounded-full border-4 border-brand bg-gold" />
                  <p className="mt-6 text-[2rem] font-bold tabular-nums leading-none text-gold">{m.year}</p>
                  <h3 className="mt-3 text-lg font-semibold text-white">{localize(m.title, locale)}</h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/70">{localize(m.text, locale)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* The people: names and roles first; portraits as small marks. */}
      {team.length > 0 && (
        <Section>
          <SectionHeading title={t("b2b.teamTitle")} subtitle={t("b2b.teamSubtitle")} />
          <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((m) => (
              <li key={m.name} className="flex items-center gap-4 border-t border-line pt-6">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-brand-soft">
                  {m.image ? (
                    <Image src={m.image} alt="" fill sizes="56px" className="object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-sm font-semibold text-brand">{m.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-ink">{m.name}</span>
                  <span className="block truncate text-sm text-muted">{localize(m.role, locale)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* One quiet way onward. */}
      <Section className="pt-0 md:pt-0">
        <div className="flex flex-col gap-3 border-t border-line pt-10 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-2xl font-semibold text-ink">{t("b2b.closing")}</p>
          <Link href="/partners" className="group inline-flex items-center gap-1.5 text-lg font-semibold text-ink underline decoration-line-strong underline-offset-[6px] transition-colors hover:decoration-ink">
            {t("b2b.closingLink")}
            <ArrowUpRight className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden />
          </Link>
        </div>
      </Section>
    </>
  );
}
