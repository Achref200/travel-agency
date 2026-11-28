import { useTranslations } from "next-intl";
import { BedDouble, Car, Compass } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** What partners can book — each line leads to the matching catalogue page. */
export function OfferSection({ hotelCount }: { hotelCount: number }) {
  const t = useTranslations("Home.offer");
  const items = [
    { href: "/hotels", Icon: BedDouble, title: t("hotels.title"), body: t("hotels.body", { count: hotelCount }) },
    { href: "/tours", Icon: Compass, title: t("experiences.title"), body: t("experiences.body") },
    { href: "/vehicles", Icon: Car, title: t("transfers.title"), body: t("transfers.body") },
  ];
  return (
    <Section>
      <SectionHeading title={t("title")} />
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {items.map(({ href, Icon, title, body }) => (
          <li key={href} className="reveal">
            <Link href={href} className="flex h-full flex-col rounded-md border border-line p-6 transition-shadow hover:shadow-card">
              <Icon className="size-7 text-brand" aria-hidden strokeWidth={1.75} />
              <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-body">{body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
