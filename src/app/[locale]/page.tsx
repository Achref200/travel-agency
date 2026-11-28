import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { getTours, getHotels, getFaqItems, getGalleryImages, getTestimonials } from "@/lib/content";
import { localize } from "@/lib/utils";
import { Hero } from "@/components/sections/Hero";
import { OfferSection } from "@/components/sections/OfferSection";
import { ScrollStatement } from "@/components/sections/ScrollStatement";
import { HotelsSection } from "@/components/sections/HotelsSection";
import { ToursSection } from "@/components/sections/ToursSection";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Testimonials } from "@/components/sections/Testimonials";
import { FaqSection } from "@/components/sections/FaqSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { JsonLd, faqSchema } from "@/components/seo/JsonLd";

// Always render at request time — requires live DB access.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/",
    title: t("home.title"),
    description: t("home.description"),
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [tours, hotels, faqItems, gallery, testimonials] = await Promise.all([
    getTours(),
    getHotels(),
    getFaqItems(),
    getGalleryImages(),
    getTestimonials(),
  ]);
  // Marwen's own photography leads the page; fall back to a hotel photo.
  const heroImage = gallery[0]?.src ?? hotels[0]?.image ?? null;
  const heroAlt = gallery[0] ? localize(gallery[0].alt, locale) : "";

  /*
   * One job: turn a visiting agency into a partner (or sign one in). Each
   * section answers a question that agency has — what can I book, what does
   * it look like, how does it work, who vouches for it — in that order.
   */
  return (
    <>
      <Hero image={heroImage} imageAlt={heroAlt} />
      <OfferSection hotelCount={hotels.length} />
      <ScrollStatement />
      <HotelsSection hotels={hotels} limit={6} />
      <ToursSection tours={tours} limit={3} />
      <HowItWorks />
      <Testimonials testimonials={testimonials} />
      <FaqSection items={faqItems} />
      <CtaBand />
      <JsonLd data={faqSchema(faqItems, locale)} />
    </>
  );
}
