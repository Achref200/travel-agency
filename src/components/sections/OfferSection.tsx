import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BLUR_DATA_URL } from "@/lib/images";

type Panel = { href: string; image: string | null; title: string; body: string; cta: string };

/**
 * What partners book, as three tall photographs. On wide screens the panel
 * under the pointer (or keyboard focus) widens and reveals its description;
 * the first one is open until then. Pure CSS (.offer-panels in globals.css).
 * On phones the panels simply stack, all open.
 */
export function OfferSection({ hotelCount, images }: { hotelCount: number; images: { hotels?: string; experiences?: string; transfers?: string } }) {
  const t = useTranslations("Home.offer");
  const panels: Panel[] = [
    { href: "/hotels", image: images.hotels ?? null, title: t("hotels.title"), body: t("hotels.body", { count: hotelCount }), cta: t("hotelsCta") },
    { href: "/tours", image: images.experiences ?? null, title: t("experiences.title"), body: t("experiences.body"), cta: t("experiencesCta") },
    { href: "/vehicles", image: images.transfers ?? null, title: t("transfers.title"), body: t("transfers.body"), cta: t("transfersCta") },
  ];

  return (
    <Section>
      <SectionHeading title={t("title")} />
      <ul className="offer-panels mt-10 flex flex-col gap-4 lg:h-[32rem] lg:flex-row">
        {panels.map((p) => (
          <li key={p.href} className="offer-panel relative min-h-[22rem] overflow-hidden rounded-lg bg-brand lg:min-h-0">
            <Link href={p.href} className="group absolute inset-0 block focus-visible:outline-offset-[-4px]">
              {p.image && (
                <Image
                  src={p.image}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  placeholder="blur"
                  blurDataURL={BLUR_DATA_URL}
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                />
              )}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand/90 via-brand/25 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 md:p-7">
                <span className="min-w-0">
                  <span className="block text-2xl font-bold text-white md:text-[1.75rem]">{p.title}</span>
                  <span className="offer-detail mt-2 block max-w-sm text-sm leading-relaxed text-white/80 md:text-base">{p.body}</span>
                  <span className="offer-detail mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    {p.cta}
                    <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
