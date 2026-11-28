import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HeartHandshake, BadgeEuro, MapPin, ShieldCheck, Mail } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CtaBand } from "@/components/sections/CtaBand";
import { InstagramIcon } from "@/components/icons/social";
import { siteConfig } from "@/config/site";
import { localize } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";
import { getTeam, getMilestones, getGalleryImages } from "@/lib/content";

export const dynamic = "force-dynamic";

const values = [
  { key: "care", Icon: HeartHandshake },
  { key: "trust", Icon: BadgeEuro },
  { key: "local", Icon: MapPin },
  { key: "safety", Icon: ShieldCheck },
] as const;


export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/about",
    title: t("about.title"),
    description: t("about.description", { siteName: siteConfig.name }),
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "About" });
  const [team, milestones, gallery] = await Promise.all([getTeam(), getMilestones(), getGalleryImages()]);
  // Marwen's own photography (Cloudinary), never stock: rule 1 in AGENTS.md.
  const photo = (i: number) => (gallery.length ? gallery[i % gallery.length].src : "/logo.jpg");

  return (
    <>
      {/* Split hero + asymmetric image collage */}
      <section className="border-b border-line bg-canvas">
        <div className="shell pt-14 md:pt-20 pb-14 md:pb-16">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
            <div>
              <p className="eyebrow">{t("eyebrow")}</p>
              <h1 className="mt-4 font-bold text-5xl md:text-7xl leading-[1.03] text-balance">
                {t("title")}
              </h1>
            </div>
            <div>
              <p className="text-lg leading-relaxed text-muted text-pretty lg:pb-2">
                {t("lead", { siteName: siteConfig.name })}
              </p>
            </div>
          </div>

          <div className="mt-10">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:auto-rows-[340px]">
              <div className="relative col-span-2 h-[240px] overflow-hidden rounded-md md:h-auto">
                <Image
                  src={photo(1)}
                  alt=""
                  fill
                  priority
                  sizes="(min-width:768px) 50vw, 100vw"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover"
                />
              </div>
              <div className="relative h-[240px] overflow-hidden rounded-md md:h-auto">
                <Image
                  src={photo(2)}
                  alt=""
                  fill
                  sizes="(min-width:768px) 25vw, 50vw"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover"
                />
              </div>
              <div className="relative h-[240px] overflow-hidden rounded-md md:h-auto">
                <Image
                  src={photo(3)}
                  alt=""
                  fill
                  sizes="(min-width:768px) 25vw, 50vw"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collective block */}
      <Section tone="canvas">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-3xl md:text-4xl text-balance">
              {t("collective.title")}
            </h2>
          </div>
          <div>
            <p className="leading-relaxed text-muted">{t("collective.body")}</p>
            <p className="mt-4 leading-relaxed text-muted">{t("body")}</p>
          </div>
        </div>
      </Section>

      {/* Our Story timeline */}
      <Section tone="shell">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHeading
              align="start"
              eyebrow={t("story.eyebrow")}
              title={t("story.title")}
              subtitle={t("story.subtitle")}
            />
            <div className="mt-8">
              <div className="aspect-[4/3] rounded-md">
                <Image
                  src={photo(4)}
                  alt=""
                  fill
                  sizes="(min-width:1024px) 34rem, 90vw"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          <div>
            <ol className="relative ms-3 space-y-9 border-s border-line ps-8">
              {milestones.map((m) => (
                <li key={m.year} className="relative">
                  <span className="absolute -start-[2.15rem] top-1.5 size-3 rounded-full bg-terracotta ring-4 ring-shell" />
                  <div className="font-bold text-2xl text-terracotta">
                    {m.year}
                  </div>
                  <h3 className="mt-1 text-xl">{localize(m.title, locale)}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">
                    {localize(m.text, locale)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* Values */}
      <Section tone="surface">
        <h2 className="text-center font-bold text-3xl md:text-4xl">
          {t("values.title")}
        </h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v) => (
            <div key={v.key}>
              <div className="h-full rounded-md border border-line bg-canvas p-7">
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <v.Icon className="size-[1.375rem]" />
                </span>
                <h3 className="mt-5 text-lg">{t(`values.${v.key}.title`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {t(`values.${v.key}.desc`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Meet the experts */}
      <Section tone="canvas">
        <SectionHeading
          align="start"
          eyebrow={t("team.eyebrow")}
          title={t("team.title")}
          subtitle={t("team.subtitle")}
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((m) => (
            <div key={m.name}>
              <figure>
                <div className="relative aspect-[4/5] overflow-hidden rounded-md">
                  <Image
                    src={m.image}
                    alt={m.name}
                    fill
                    sizes="(min-width:1024px) 20rem, 45vw"
                    placeholder="blur"
                    blurDataURL={BLUR_DATA_URL}
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg leading-tight">{m.name}</h3>
                    <p className="mt-0.5 text-sm text-terracotta">
                      {localize(m.role, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {siteConfig.social.instagram && (
                      <a
                        href={siteConfig.social.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${m.name} on Instagram`}
                        className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-gold hover:text-brand"
                      >
                        <InstagramIcon className="size-4" />
                      </a>
                    )}
                    <a
                      href={`mailto:${siteConfig.contact.email}`}
                      aria-label={`Email ${m.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-gold hover:text-brand"
                    >
                      <Mail className="size-4" />
                    </a>
                  </div>
                </figcaption>
              </figure>
            </div>
          ))}
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
