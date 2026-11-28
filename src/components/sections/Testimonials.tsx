import { useLocale, useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Rail } from "@/components/motion/Rail";
import type { Testimonial } from "@/data/testimonials";
import { localize } from "@/lib/utils";

/**
 * Travellers' words as a slider: one large quote per view on phones, two on
 * wide screens, moved with the arrows, a swipe or the trackpad.
 */
export function Testimonials({ testimonials }: { testimonials: Testimonial[] }) {
  const t = useTranslations("Testimonials");
  const home = useTranslations("Home");
  const locale = useLocale();

  // Fully admin-driven — hide the section when there are no published reviews.
  if (testimonials.length === 0) return null;

  return (
    <Section>
      <Rail
        label={t("title")}
        previousLabel={home("previous")}
        nextLabel={home("next")}
        itemClassName="w-[88%] md:w-[calc(50%-0.625rem)]"
        heading={<SectionHeading title={t("title")} subtitle={t("subtitle")} />}
      >
        {testimonials.map((item, i) => {
          const stars = Math.max(0, Math.min(5, Math.round(item.rating)));
          const initials = item.author
            .split(/\s+/)
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();
          return (
            <figure key={`${item.author}-${i}`} className="flex h-full flex-col rounded-lg bg-soft p-7 md:p-10">
              {stars > 0 && (
                <div className="flex items-center gap-1" role="img" aria-label={`${stars} / 5`}>
                  {Array.from({ length: stars }).map((_, s) => (
                    <Star key={s} className="size-4 fill-gold text-gold" aria-hidden />
                  ))}
                </div>
              )}
              <blockquote className="mt-5 flex-1 text-pretty text-lg leading-relaxed text-ink md:text-[1.375rem] md:leading-[1.5]">
                “{localize(item.quote, locale)}”
              </blockquote>
              <figcaption className="mt-8 flex items-center gap-3">
                <span aria-hidden className="inline-flex size-11 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
                  {initials}
                </span>
                <span>
                  <span className="block font-semibold text-ink">{item.author}</span>
                  {item.origin && <span className="block text-sm text-muted">{item.origin}</span>}
                </span>
              </figcaption>
            </figure>
          );
        })}
      </Rail>
    </Section>
  );
}
