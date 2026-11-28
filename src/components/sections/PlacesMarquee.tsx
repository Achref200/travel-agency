import { useTranslations } from "next-intl";

/* Proper names, the same in every language. */
const PLACES = ["Sultanahmet", "Taksim", "Galata", "Laleli", "Bosphorus", "Balat", "Kadıköy", "Ortaköy", "Princes' Islands", "Sapanca", "Bursa", "Cappadocia"];

/**
 * A slow band of the places partners send travellers to. Decorative motion:
 * it pauses on hover and stands still (wrapping) for reduced motion. The list
 * is rendered twice so the loop is seamless; the copy is hidden from readers.
 */
export function PlacesMarquee() {
  const t = useTranslations("Home");
  const row = (hidden?: boolean) => (
    <ul aria-hidden={hidden} className="marquee-row flex shrink-0 items-center gap-10 pe-10">
      {PLACES.map((place) => (
        <li key={place} className="flex items-center gap-10 whitespace-nowrap text-[clamp(1.5rem,3vw,2.5rem)] font-semibold tracking-tight text-ink/85">
          {place}
          <span aria-hidden className="size-2 rotate-45 bg-gold" />
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-label={t("marqueeLabel")} className="border-y border-line-soft py-7">
      <p className="sr-only">{t("marqueeLabel")}</p>
      <div className="marquee flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        {row()}
        {row(true)}
      </div>
    </section>
  );
}
