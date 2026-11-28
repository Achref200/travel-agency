import Image from "next/image";
import { useLocale } from "next-intl";
import { MapPin, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Hotel } from "@/data/hotels";
import { localize } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";

/**
 * Hotel card (design system: photo with 14px radius, then text on the page —
 * no boxed card, no hover zoom). No price: rates are for partner agencies and
 * live in the partner space.
 */
export function HotelCard({ hotel, priority }: { hotel: Hotel; priority?: boolean }) {
  const locale = useLocale();
  const name = localize(hotel.name, locale).trim();

  return (
    <Link href={`/hotels/${hotel.slug}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-soft">
        <Image
          src={hotel.image}
          alt={name}
          fill
          sizes="(min-width: 1024px) 24rem, (min-width: 640px) 45vw, 92vw"
          placeholder="blur"
          blurDataURL={BLUR_DATA_URL}
          priority={priority}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold leading-snug text-ink group-hover:underline">{name}</h3>
        {hotel.stars > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 text-sm text-ink">
            <Star className="size-3.5 fill-ink" aria-hidden />
            {hotel.stars}
          </span>
        )}
      </div>
      <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-muted">
        <MapPin className="size-3.5" aria-hidden />
        {hotel.location}
      </p>
    </Link>
  );
}
