import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Tour } from "@/data/tours";
import { localize, plainText } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";

function durationLabel(hours: number): string {
  return hours >= 24 ? `${Math.round(hours / 24)}d` : `${hours}h`;
}

/** Experience card, same anatomy as HotelCard. No price (partner rates only). */
export function TourCard({ tour, priority }: { tour: Tour; priority?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("Tours");
  const title = localize(tour.title, locale).trim();

  return (
    <Link href={`/tours/${tour.slug}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-soft">
        <Image
          src={tour.image}
          alt={title}
          fill
          sizes="(min-width: 1024px) 24rem, (min-width: 640px) 45vw, 92vw"
          placeholder="blur"
          blurDataURL={BLUR_DATA_URL}
          priority={priority}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
        />
        {tour.bestSeller && (
          <span className="absolute start-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink shadow-card">{t("bestSeller")}</span>
        )}
      </div>
      <h3 className="mt-3 text-base font-semibold leading-snug text-ink group-hover:underline">{title}</h3>
      <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-muted">
        <Clock className="size-3.5" aria-hidden />
        {durationLabel(tour.durationHours)} · {localize(tour.category, locale)}
      </p>
      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-body">{plainText(localize(tour.summary, locale))}</p>
    </Link>
  );
}
