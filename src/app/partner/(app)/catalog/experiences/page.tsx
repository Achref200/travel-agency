import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Clock } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { CatalogToolbar } from "@/components/partner/CatalogToolbar";
import { requirePartner } from "@/server/auth/session";
import { listCatalogTours } from "@/server/catalog";
import { formatMoney } from "@/server/money";
import { CatalogTabs } from "@/components/partner/CatalogTabs";

export const metadata: Metadata = { title: "Experiences" };

type Search = { q?: string; category?: string; length?: string; basis?: string; sort?: string };

const LENGTHS: Record<string, (hours: number) => boolean> = {
  short: (h) => h <= 4,
  day: (h) => h > 4 && h < 24,
  multi: (h) => h >= 24,
};
const duration = (h: number) => (h >= 24 ? `${Math.round(h / 24)} days` : `${h} hours`);

export default async function PartnerExperiencesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requirePartner();
  const sp = await searchParams;
  const tours = await listCatalogTours();
  const categories = [...new Set(tours.map((t) => t.category).filter(Boolean))].sort();

  const term = sp.q?.trim().toLowerCase() ?? "";
  const shown = tours
    .filter((t) => !term || [t.name, t.category, t.summary].some((f) => f.toLowerCase().includes(term)))
    .filter((t) => !sp.category || t.category === sp.category)
    .filter((t) => !sp.length || !LENGTHS[sp.length] || LENGTHS[sp.length](t.durationHours))
    .filter((t) => !sp.basis || t.priceType === sp.basis)
    .sort((a, b) => {
      const price = (t: typeof a) => t.priceCents || Number.MAX_SAFE_INTEGER;
      if (sp.sort === "price_desc") return b.priceCents - a.priceCents;
      if (sp.sort === "duration") return a.durationHours - b.durationHours;
      if (sp.sort === "name") return a.name.localeCompare(b.name);
      return price(a) - price(b);
    });

  return (
    <>
      <CatalogTabs current="experiences" />
      <PageHeader title="Experiences" description="Tours, cruises and day trips with a private guide or driver." />
      <CatalogToolbar
        action="/partner/catalog/experiences"
        q={sp.q ?? ""}
        placeholder="Tour, place or theme"
        selects={[
          { name: "category", label: "Category", value: sp.category ?? "", options: [{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))] },
          {
            name: "length",
            label: "Length",
            value: sp.length ?? "",
            options: [
              { value: "", label: "Any length" },
              { value: "short", label: "Up to 4 hours" },
              { value: "day", label: "Full day" },
              { value: "multi", label: "Several days" },
            ],
          },
          {
            name: "basis",
            label: "Price basis",
            value: sp.basis ?? "",
            options: [
              { value: "", label: "Per person or group" },
              { value: "person", label: "Per person" },
              { value: "group", label: "Private group" },
            ],
          },
          {
            name: "sort",
            label: "Sort",
            value: sp.sort ?? "price_asc",
            options: [
              { value: "price_asc", label: "Lowest price first" },
              { value: "price_desc", label: "Highest price first" },
              { value: "duration", label: "Shortest first" },
              { value: "name", label: "Name" },
            ],
          },
        ]}
      />
      <p className="mt-5 text-sm text-muted">
        {shown.length} of {tours.length} experience{tours.length === 1 ? "" : "s"}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No experience matches these filters">
            <Link href="/partner/catalog/experiences" className="font-medium text-ink underline underline-offset-4">
              Show all experiences
            </Link>
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t, i) => (
            <li key={t.slug}>
              <Link href={`/partner/catalog/experiences/${t.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-soft">
                  <Image
                    src={t.image}
                    alt=""
                    fill
                    priority={i < 3}
                    sizes="(min-width:1280px) 22rem, (min-width:640px) 45vw, 100vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                </div>
                <h2 className="mt-3 text-base font-semibold text-ink group-hover:underline">{t.name}</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                  <Clock className="size-3.5" aria-hidden />
                  {duration(t.durationHours)} · {t.category}
                </p>
                <p className="mt-1.5 text-base text-ink">
                  {t.priceCents > 0 ? (
                    <>
                      <span className="font-semibold tabular-nums">{formatMoney(t.priceCents, t.currency)}</span> {t.priceType === "group" ? "per group" : "per person"}
                    </>
                  ) : (
                    <span className="text-muted">Price on request</span>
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
