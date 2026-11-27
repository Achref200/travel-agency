import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Clock, MapPin, Star } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { requirePartner } from "@/server/auth/session";
import { listCatalogHotels, listCatalogTours } from "@/server/catalog";
import { formatMoney } from "@/server/money";

export const metadata: Metadata = { title: "Book" };

const TABS = [
  { key: "hotels", label: "Hotels" },
  { key: "experiences", label: "Experiences" },
] as const;

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  await requirePartner();
  const { tab = "hotels", q = "" } = await searchParams;
  const term = q.trim().toLowerCase();
  const [hotels, tours] = await Promise.all([listCatalogHotels(), listCatalogTours()]);
  const matches = (...fields: string[]) => !term || fields.some((f) => f.toLowerCase().includes(term));
  const shownHotels = hotels.filter((h) => matches(h.name, h.location));
  const shownTours = tours.filter((t) => matches(t.name, t.category, t.summary));

  return (
    <>
      <PageHeader title="Book for a client" description="Partner rates, live. Pick a hotel or an experience, choose the dates and send the request." />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line">
        <nav className="flex gap-6" aria-label="Catalogue">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/partner/catalog?tab=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn("-mb-px border-b-2 pb-3 text-base font-semibold", tab === t.key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}
            >
              {t.label} <span className="font-normal text-muted">{t.key === "hotels" ? shownHotels.length : shownTours.length}</span>
            </Link>
          ))}
        </nav>
        <form action="/partner/catalog" className="mb-3">
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={q} placeholder="Search by name or area" aria-label="Search the catalogue" className="h-10 w-64 rounded-full border border-line-strong px-4 text-sm outline-none focus:border-ink" />
        </form>
      </div>

      {tab === "experiences" ? (
        shownTours.length === 0 ? (
          <EmptyState title="No experience matches this search" />
        ) : (
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            {shownTours.map((t) => (
              <li key={t.slug}>
                <Link href={`/partner/catalog/experiences/${t.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-soft">
                    <Image src={t.image} alt="" fill sizes="(min-width:1280px) 22rem, (min-width:640px) 45vw, 100vw" className="object-cover" />
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink group-hover:underline">{t.name}</h3>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                    <Clock className="size-3.5" aria-hidden />
                    {t.durationHours >= 24 ? `${Math.round(t.durationHours / 24)} days` : `${t.durationHours} hours`} · {t.category}
                  </p>
                  <p className="mt-1.5 text-base text-ink">
                    <span className="font-semibold tabular-nums">{formatMoney(t.priceCents)}</span> {t.priceType === "group" ? "per group" : "per person"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : shownHotels.length === 0 ? (
        <EmptyState title="No hotel matches this search" />
      ) : (
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shownHotels.map((h) => {
            const rates = Object.values(h.rates).filter((c) => c > 0);
            const from = rates.length ? Math.min(...rates) : 0;
            return (
              <li key={h.slug}>
                <Link href={`/partner/catalog/hotels/${h.slug}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-soft">
                    <Image src={h.image} alt="" fill sizes="(min-width:1280px) 22rem, (min-width:640px) 45vw, 100vw" className="object-cover" />
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink group-hover:underline">{h.name.trim()}</h3>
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
                    {from > 0 ? (
                      <>
                        From <span className="font-semibold tabular-nums">{formatMoney(from)}</span> per night
                      </>
                    ) : (
                      <span className="text-muted">Price on request</span>
                    )}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
