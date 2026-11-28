import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Rail } from "@/components/motion/Rail";
import type { Hotel } from "@/data/hotels";
import { HotelCard } from "./HotelCard";

/** Home: a sideways rail of hotels, Airbnb-style, ending with a link to all of them. */
export function HotelsSection({ hotels, limit = 12 }: { hotels: Hotel[]; limit?: number }) {
  const t = useTranslations("Hotels");
  const nav = useTranslations("Home");
  const list = hotels.slice(0, limit);
  if (list.length === 0) return null;

  return (
    <Section id="hotels">
      <Rail
        label={t("title")}
        previousLabel={nav("previous")}
        nextLabel={nav("next")}
        heading={<SectionHeading title={t("title")} subtitle={t("subtitle")} />}
        action={
          <Link href="/hotels" className="hidden text-sm font-semibold text-ink underline underline-offset-4 md:inline">
            {t("viewAll")}
          </Link>
        }
      >
        {list.map((hotel, i) => (
          <HotelCard key={hotel.slug} hotel={hotel} priority={i < 2} />
        ))}
      </Rail>
      <Link href="/hotels" className="mt-4 inline-block text-sm font-semibold text-ink underline underline-offset-4 md:hidden">
        {t("viewAll")}
      </Link>
    </Section>
  );
}
