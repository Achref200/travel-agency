import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Clock, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { localize, plainText } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";
import { Section } from "@/components/ui/Section";
import { PartnerBox } from "@/components/sections/PartnerBox";
import {
  JsonLd,
  tourSchema,
  breadcrumbSchema,
} from "@/components/seo/JsonLd";
import { getTour } from "@/lib/content";

// Render on every request — no DB access needed at build time.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const tour = await getTour(slug);
  if (!tour) return {};
  return pageMetadata({
    locale,
    path: `/tours/${slug}`,
    title: localize(tour.title, locale),
    description: plainText(localize(tour.summary, locale)),
    image: tour.image,
  });
}

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const tour = await getTour(slug);
  if (!tour) notFound();

  const t = await getTranslations("Tours");
  const tNav = await getTranslations("Nav");

  const durationText =
    tour.durationHours >= 24
      ? `${Math.round(tour.durationHours / 24)}d`
      : `${tour.durationHours}h`;

  return (
    <article>
      {/* Banner */}
      <section className="relative isolate flex min-h-[420px] items-end overflow-hidden bg-sea md:h-[62vh]">
        <div className="absolute inset-0 -z-10">
          <Image
            src={tour.image}
            alt=""
            fill
            priority
            sizes="100vw"
            placeholder="blur"
            blurDataURL={BLUR_DATA_URL}
            className="object-cover"
          />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-sea via-sea/60 to-sea/20" />

        <div className="shell pb-12 pt-24 text-canvas">
          <nav aria-label="Breadcrumb" className="text-sm text-canvas/70">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="hover:text-canvas">
                  {tNav("home")}
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li>
                <Link href="/tours" className="hover:text-canvas">
                  {tNav("tours")}
                </Link>
              </li>
            </ol>
          </nav>

          <span className="mt-4 inline-block rounded-full bg-canvas/15 px-3 py-1 text-xs font-medium backdrop-blur">
            {localize(tour.category, locale)}
          </span>
          <h1 className="mt-4 max-w-3xl font-bold text-4xl md:text-5xl text-balance">
            {localize(tour.title, locale)}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-canvas/85">
            <span className="inline-flex items-center gap-2">
              <Clock className="size-[1.125rem] text-gold" />
              {durationText}
            </span>
          </div>
        </div>
      </section>

      {/* Body */}
      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div>
              <p className="text-xl leading-relaxed text-ink text-pretty">
                {plainText(localize(tour.summary, locale))}
              </p>
              <p className="mt-5 leading-relaxed text-muted">
                {plainText(localize(tour.description, locale))}
              </p>

              <h2 className="mt-10 text-2xl">{t("guide")}</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {tour.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                      <Check className="size-3.5" />
                    </span>
                    <span className="text-ink">{localize(h, locale)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Booking happens in the partner space, not on the public site. */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-24">
              <PartnerBox partnerHref={`/partner/catalog/experiences/${tour.slug}`} />
            </div>
          </div>
        </div>
      </Section>

      <JsonLd
        data={[
          tourSchema(tour, locale),
          breadcrumbSchema([
            { name: tNav("home"), path: "/" },
            { name: tNav("tours"), path: "/tours" },
            { name: localize(tour.title, locale), path: `/tours/${slug}` },
          ]),
        ]}
      />
    </article>
  );
}
