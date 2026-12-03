import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, Clock } from "lucide-react";
import { BookingRequestForm } from "@/components/app/BookingRequestForm";
import { requirePartner } from "@/server/auth/session";
import { getCatalogTour } from "@/server/catalog";
import { getWallets } from "@/server/ledger";
import { availableByCurrency } from "@/server/wallets";
import { formatMoney } from "@/server/money";
import { previewQuoteAction, requestBookingAction } from "../../../../actions";
import { bookingBounds } from "../../_bounds";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const tour = await getCatalogTour((await params).slug);
  return { title: tour?.name ?? "Experience" };
}

export default async function PartnerExperiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await requirePartner();
  const { slug } = await params;
  const [tour, wallets, bounds] = await Promise.all([getCatalogTour(slug), getWallets(actor.partnerId!), bookingBounds()]);
  if (!tour) notFound();

  const basis = tour.priceType === "group" ? "per group" : "per person";
  const duration = tour.durationHours >= 24 ? `${Math.round(tour.durationHours / 24)} days` : `${tour.durationHours} hours`;

  return (
    <>
      <Link href="/partner/catalog/experiences" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> All experiences
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-soft">
          <Image src={tour.image} alt="" fill sizes="(min-width:1024px) 34rem, 100vw" className="object-cover" priority />
        </div>
        <div>
          <p className="text-sm text-muted">{tour.category}</p>
          <h1 className="mt-1 text-[1.75rem] font-bold leading-tight text-ink">{tour.name}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink">
            <Clock className="size-3.5" aria-hidden /> {duration}
          </p>
          <p className="mt-5 text-lg text-ink">{tour.summary}</p>
          <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-body">{tour.description}</p>
          {tour.highlights.length > 0 && (
            <ul className="mt-6 space-y-2.5">
              {tour.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5 text-base text-ink">
                  <Check className="mt-1 size-4 shrink-0" aria-hidden /> {h}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-base text-ink">
            Partner rate <span className="font-semibold tabular-nums">{formatMoney(tour.priceCents, tour.currency)}</span> {basis}
          </p>
        </div>
      </div>

      <div className="mt-12 border-t border-line-soft pt-10">
        <BookingRequestForm
          productType="TOUR"
          productSlug={tour.slug}
          productName={tour.name}
          priceNote={`${formatMoney(tour.priceCents, tour.currency)} ${basis}`}
          currency={tour.currency}
          bounds={bounds}
          available={availableByCurrency(wallets)}
          action={requestBookingAction}
          preview={previewQuoteAction}
        />
      </div>
    </>
  );
}
