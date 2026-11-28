import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/ui/Section";
import { HotelCard } from "@/components/sections/HotelCard";
import { getHotels } from "@/lib/content";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Hotels" });
  return pageMetadata({
    locale,
    path: "/hotels",
    title: t("meta.title"),
    description: t("meta.description"),
  });
}

/** Locations are free text ("Laleli,Istanbul", "Laleli, Fatih"): group by the district. */
const areaOf = (location: string) => location.split(",")[0].trim();

export default async function HotelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ area?: string }>;
}) {
  const { locale } = await params;
  const { area } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Hotels" });
  const all = await getHotels();
  const counts = new Map<string, number>();
  for (const h of all) {
    const a = areaOf(h.location);
    if (a) counts.set(a, (counts.get(a) ?? 0) + 1);
  }
  const areas = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const current = area && counts.has(area) ? area : null;
  const hotels = current ? all.filter((h) => areaOf(h.location) === current) : all;
  const chip = (active: boolean) =>
    cn(
      "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors",
      active ? "border-ink bg-ink text-canvas" : "border-line text-ink hover:border-ink",
    );

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <Section tone="canvas" className="pt-8 md:pt-10">
        {areas.length > 1 && (
          <nav aria-label={t("areaLabel")} className="rail-track -mx-6 mb-10 flex gap-2 overflow-x-auto px-6 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
            <Link href="/hotels" scroll={false} aria-current={current ? undefined : "page"} className={chip(!current)}>
              {t("allAreas")} <span className="tabular-nums opacity-60">{all.length}</span>
            </Link>
            {areas.map(([name, n]) => (
              <Link key={name} href={{ pathname: "/hotels", query: { area: name } }} scroll={false} aria-current={current === name ? "page" : undefined} className={chip(current === name)}>
                {name} <span className="tabular-nums opacity-60">{n}</span>
              </Link>
            ))}
          </nav>
        )}
        {hotels.length === 0 ? (
          <p className="text-muted">—</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hotels.map((hotel, i) => (
              <div key={hotel.slug}>
                <HotelCard hotel={hotel} priority={i < 3} />
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
