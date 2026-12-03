import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { CatalogToolbar } from "@/components/partner/CatalogToolbar";
import { requirePartner } from "@/server/auth/session";
import { listCatalogHotels } from "@/server/catalog";
import { formatMoney } from "@/server/money";
import { CatalogTabs } from "@/components/partner/CatalogTabs";

export const metadata: Metadata = { title: "Hotels" };

type Search = { q?: string; area?: string; stars?: string; max?: string; sort?: string };

export default async function PartnerHotelsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePartner();
  const sp = await searchParams;
  const hotels = (await listCatalogHotels()).map((h) => {
    const rates = Object.values(h.rates).filter((c) => c > 0);
    // Locations are free text ("Laleli,Istanbul", "Laleli, Fatih"): group by the district.
    const area = h.location.split(",")[0].trim();
    return { ...h, name: h.name.trim(), area, from: rates.length ? Math.min(...rates) : 0 };
  });
  const areas = [...new Set(hotels.map((h) => h.area).filter(Boolean))].sort();

  const term = sp.q?.trim().toLowerCase() ?? "";
  const minStars = Number(sp.stars) || 0;
  const maxCents = (Number(sp.max) || 0) * 100;
  const shown = hotels
    .filter((h) => !term || h.name.toLowerCase().includes(term) || h.location.toLowerCase().includes(term))
    .filter((h) => !sp.area || h.area === sp.area)
    .filter((h) => h.stars >= minStars)
    .filter((h) => !maxCents || (h.from > 0 && h.from <= maxCents))
    .sort((a, b) => {
      // Priced-on-request hotels go last for price sorts.
      const price = (h: typeof a) => h.from || Number.MAX_SAFE_INTEGER;
      if (sp.sort === "price_desc") return b.from - a.from;
      if (sp.sort === "stars") return b.stars - a.stars || price(a) - price(b);
      if (sp.sort === "name") return a.name.localeCompare(b.name);
      return price(a) - price(b);
    });

  return (
    <>
      <CatalogTabs current="hotels" />
      <PageHeader title="Hotels" description="Partner rates per room and night, confirmed by Marwen Travel within the day." />
      <CatalogToolbar
        action="/partner/catalog/hotels"
        q={sp.q ?? ""}
        placeholder="Hotel or neighbourhood"
        selects={[
          { name: "area", label: "Neighbourhood", value: sp.area ?? "", options: [{ value: "", label: "All neighbourhoods" }, ...areas.map((a) => ({ value: a, label: a }))] },
          {
            name: "stars",
            label: "Stars",
            value: sp.stars ?? "",
            options: [
              { value: "", label: "Any category" },
              { value: "5", label: "5 stars" },
              { value: "4", label: "4 stars and up" },
              { value: "3", label: "3 stars and up" },
            ],
          },
          {
            name: "max",
            label: "Budget per night",
            value: sp.max ?? "",
            options: [
              { value: "", label: "Any budget" },
              { value: "80", label: "Up to 80 / night" },
              { value: "120", label: "Up to 120 / night" },
              { value: "200", label: "Up to 200 / night" },
            ],
          },
          {
            name: "sort",
            label: "Sort",
            value: sp.sort ?? "price_asc",
            options: [
              { value: "price_asc", label: "Lowest rate first" },
              { value: "price_desc", label: "Highest rate first" },
              { value: "stars", label: "Category" },
              { value: "name", label: "Name" },
            ],
          },
        ]}
      />
      <p className="mt-5 text-sm text-muted">
        {shown.length} of {hotels.length} hotel{hotels.length === 1 ? "" : "s"}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No hotel matches these filters">
            <Link href="/partner/catalog/hotels" className="font-medium text-ink underline underline-offset-4">
              Show all hotels
            </Link>
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((h, i) => (
            <li key={h.slug}>
              <Link href={`/partner/catalog/hotels/${h.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-soft">
                  <Image
                    src={h.image}
                    alt=""
                    fill
                    priority={i < 3}
                    sizes="(min-width:1280px) 22rem, (min-width:640px) 45vw, 100vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-ink group-hover:underline">{h.name}</h2>
                  {h.stars > 0 && (
                    <span className="flex shrink-0 items-center gap-1 text-sm text-ink" aria-label={`${h.stars} stars`}>
                      <Star className="size-3.5 fill-ink" aria-hidden />
                      {h.stars}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin className="size-3.5" aria-hidden />
                  {h.location}
                </p>
                <p className="mt-1.5 text-base text-ink">
                  {h.from > 0 ? (
                    <>
                      From <span className="font-semibold tabular-nums">{formatMoney(h.from, h.currency)}</span> per night
                    </>
                  ) : (
                    <span className="text-muted">Rate on request</span>
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
