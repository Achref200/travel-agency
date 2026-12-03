import type { Metadata } from "next";
import Image from "next/image";
import { Briefcase, Users } from "lucide-react";
import { BookingRequestForm } from "@/components/app/BookingRequestForm";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { requirePartner } from "@/server/auth/session";
import { listCatalogRoutes, listCatalogVehicles, ROUTE_CATEGORIES } from "@/server/catalog";
import { getWallets } from "@/server/ledger";
import { availableByCurrency } from "@/server/wallets";
import { formatMoney } from "@/server/money";
import { previewQuoteAction, requestBookingAction } from "../../../actions";
import { bookingBounds } from "../_bounds";
import { CatalogTabs } from "@/components/partner/CatalogTabs";

export const metadata: Metadata = { title: "Transfers" };

export default async function PartnerTransfersPage({ searchParams }: { searchParams: Promise<{ route?: string }> }) {
  const actor = await requirePartner();
  const sp = await searchParams;
  const [routes, vehicles, wallets, bounds] = await Promise.all([listCatalogRoutes(), listCatalogVehicles(), getWallets(actor.partnerId!), bookingBounds()]);
  const priced = routes.filter((r) => r.priceCents > 0);
  const preselected = priced.some((r) => r.id === sp.route) ? sp.route! : "";

  return (
    <>
      <CatalogTabs current="transfers" />
      <PageHeader title="Transfers" description="Private airport and city transfers. One price per vehicle and direction, whatever the number of passengers." />

      {priced.length === 0 || vehicles.length === 0 ? (
        <EmptyState title="Transfers are not open for booking yet">Ask Marwen Travel for a quote in the meantime.</EmptyState>
      ) : (
        <>
          <section aria-labelledby="fleet" className="mb-12">
            <h2 id="fleet" className="sr-only">
              Fleet
            </h2>
            <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
              {vehicles.map((v) => (
                <li key={v.slug} className="w-64 shrink-0 snap-start">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-soft">
                    <Image src={v.image} alt="" fill sizes="16rem" className="object-cover" />
                  </div>
                  <p className="mt-3 text-base font-semibold text-ink">{v.name}</p>
                  <p className="text-sm text-muted">{v.className}</p>
                  <p className="mt-1 flex gap-4 text-sm text-ink">
                    <span className="flex items-center gap-1.5">
                      <Users className="size-3.5" aria-hidden /> {v.passengers}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="size-3.5" aria-hidden /> {v.luggage}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <div className="border-t border-line-soft pt-10">
            <BookingRequestForm
              productType="TRANSFER"
              productSlug={preselected}
              productName="Private transfer"
              routes={priced.map((r) => ({
                id: r.id,
                label: `${r.from} → ${r.to}`,
                group: ROUTE_CATEGORIES[r.category] ?? "Other",
                price: formatMoney(r.priceCents, r.currency),
                currency: r.currency,
              }))}
              vehicles={vehicles}
              bounds={bounds}
              available={availableByCurrency(wallets)}
              action={requestBookingAction}
              preview={previewQuoteAction}
            />
          </div>
        </>
      )}
    </>
  );
}
