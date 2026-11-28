import { useTranslations } from "next-intl";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import type { Tour } from "@/data/tours";
import { TourCard } from "./TourCard";

export function ToursSection({ tours, limit }: { tours: Tour[]; limit?: number }) {
  const t = useTranslations("Tours");
  const list = limit ? tours.slice(0, limit) : tours;
  if (list.length === 0) return null;

  return (
    <Section id="tours">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <SectionHeading title={t("title")} subtitle={t("subtitle")} />
        <Button href="/tours" variant="secondary">
          {t("viewAll")}
        </Button>
      </div>
      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((tour, i) => (
          <TourCard key={tour.slug} tour={tour} priority={i < 3} />
        ))}
      </div>
    </Section>
  );
}
