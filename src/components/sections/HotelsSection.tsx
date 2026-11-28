import { useTranslations } from "next-intl";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import type { Hotel } from "@/data/hotels";
import { HotelCard } from "./HotelCard";

export function HotelsSection({ hotels, limit }: { hotels: Hotel[]; limit?: number }) {
  const t = useTranslations("Hotels");
  const list = limit ? hotels.slice(0, limit) : hotels;
  if (list.length === 0) return null;

  return (
    <Section id="hotels">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <SectionHeading title={t("title")} subtitle={t("subtitle")} />
        <Button href="/hotels" variant="secondary">
          {t("viewAll")}
        </Button>
      </div>
      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((hotel, i) => (
          <HotelCard key={hotel.slug} hotel={hotel} priority={i < 3} />
        ))}
      </div>
    </Section>
  );
}
