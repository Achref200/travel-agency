import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { getTours, getHotels, getFaqItems, getGalleryImages, getTestimonials, getVehicles } from "@/lib/content";
import { localize } from "@/lib/utils";
import { Hero } from "@/components/sections/Hero";
import { OfferSection } from "@/components/sections/OfferSection";
import { ScrollStatement } from "@/components/sections/ScrollStatement";
import { PlacesMarquee } from "@/components/sections/PlacesMarquee";
import { HotelsSection } from "@/components/sections/HotelsSection";
import { ToursSection } from "@/components/sections/ToursSection";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Testimonials } from "@/components/sections/Testimonials";
import { FaqSection } from "@/components/sections/FaqSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { JsonLd, faqSchema } from "@/components/seo/JsonLd";

/** The hotel whose photograph represents "Hotels" on the home page (falls back to the first hotel). */
const HOME_HOTELS_PANEL = "my-assos-hotel-istanbul";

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

  const [tours, hotels, faqItems, gallery, testimonials, vehicles] = await Promise.all([
    getTours(),
    getHotels(),
    getFaqItems(),
    getGalleryImages(),
    getTestimonials(),
    getVehicles(),
  ]);
  // Marwen's own photography leads the hero; hotels and tours fill the rest.
  const heroPhotos = [
    ...gallery.map((g) => ({ src: g.src, alt: localize(g.alt, locale) })),
    ...tours.slice(0, 2).map((t) => ({ src: t.image, alt: localize(t.title, locale) })),
    ...hotels.slice(0, 2).map((h) => ({ src: h.image, alt: localize(h.name, locale) })),
  ].filter((p, i, all) => p.src && all.findIndex((q) => q.src === p.src) === i);
  const featuredHotel = hotels[0] ? localize(hotels[0].name, locale).trim() : undefined;

  /*
   * One job: turn a visiting agency into a partner (or sign one in). Each
   * section answers a question that agency has — what can I book, what does
   * it look like, how does it work, who vouches for it — in that order.
   */
  return (
    <>
      <Hero photos={heroPhotos} hotelName={featuredHotel} />
      <PlacesMarquee />
      <OfferSection
        hotelCount={hotels.length}
        images={{ hotels: (hotels.find((h) => h.slug === HOME_HOTELS_PANEL) ?? hotels[0])?.image, experiences: tours[0]?.image, transfers: vehicles[0]?.image }}
      />
      <ScrollStatement />
      <HotelsSection hotels={hotels} />
      <ToursSection tours={tours} />
      <HowItWorks />
      <Testimonials testimonials={testimonials} />
      <FaqSection items={faqItems} />
      <CtaBand />
      <JsonLd data={faqSchema(faqItems, locale)} />
    </>
  );
}
