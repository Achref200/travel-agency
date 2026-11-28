import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Rail } from "@/components/motion/Rail";
import type { Tour } from "@/data/tours";
import { TourCard } from "./TourCard";

/** Home: experiences as a sideways rail, after the hotels. */
export function ToursSection({ tours, limit = 10 }: { tours: Tour[]; limit?: number }) {
  const t = useTranslations("Tours");
  const home = useTranslations("Home");
  const list = tours.slice(0, limit);
  if (list.length === 0) return null;

  return (
    <Section id="tours" className="pt-4 md:pt-6">
      <Rail
        label={home("railsTours")}
        previousLabel={home("previous")}
        nextLabel={home("next")}
        itemClassName="w-[82%] sm:w-[46%] lg:w-[31.5%]"
        heading={<SectionHeading title={home("railsTours")} subtitle={home("railsToursSub")} />}
        action={
          <Link href="/tours" className="hidden text-sm font-semibold text-ink underline underline-offset-4 md:inline">
            {t("viewAll")}
          </Link>
        }
      >
        {list.map((tour) => (
          <TourCard key={tour.slug} tour={tour} />
        ))}
      </Rail>
      <Link href="/tours" className="mt-4 inline-block text-sm font-semibold text-ink underline underline-offset-4 md:hidden">
        {t("viewAll")}
      </Link>
    </Section>
  );
}
