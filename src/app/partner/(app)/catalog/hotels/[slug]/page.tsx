import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MapPin, Star } from "lucide-react";
import { BookingRequestForm } from "@/components/app/BookingRequestForm";
import { ROOM_TYPES } from "@/data/hotels";
import { requirePartner } from "@/server/auth/session";
import { getCatalogHotel, ROOM_CAPACITY } from "@/server/catalog";
import { getWallets } from "@/server/ledger";
import { availableByCurrency } from "@/server/wallets";
import { formatMoney } from "@/server/money";
import { previewQuoteAction, requestBookingAction } from "../../../../actions";
import { bookingBounds } from "../../_bounds";

const ROOM_LABELS = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const hotel = await getCatalogHotel((await params).slug);
  return { title: hotel?.name.trim() ?? "Hotel" };
}

export default async function PartnerHotelPage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await requirePartner();
  const { slug } = await params;
  const [hotel, wallets, bounds] = await Promise.all([getCatalogHotel(slug), getWallets(actor.partnerId!), bookingBounds()]);
  if (!hotel) notFound();

  const photos = [hotel.image, ...hotel.images.filter((i) => i !== hotel.image)].slice(0, 5);
  const rooms = ROOM_TYPES.map((t) => ({
    value: t,
    label: ROOM_LABELS[t],
    capacity: ROOM_CAPACITY[t],
    rate: formatMoney(hotel.rates[t], hotel.currency),
    available: hotel.rates[t] > 0,
  }));

  return (
    <>
      <Link href="/partner/catalog/hotels" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> All hotels
      </Link>

      <h1 className="text-[1.75rem] font-bold leading-tight text-ink">{hotel.name.trim()}</h1>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink">
        {hotel.stars > 0 && (
          <span className="flex items-center gap-1">
            <Star className="size-3.5 fill-ink" aria-hidden /> {hotel.stars}-star hotel
          </span>
        )}
        <span className="flex items-center gap-1 text-muted">
          <MapPin className="size-3.5" aria-hidden /> {hotel.location}
        </span>
      </p>

      <div className="mt-6 grid h-[22rem] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-md">
        {photos.map((src, i) => (
          <div key={src} className={i === 0 ? "relative col-span-4 row-span-2 sm:col-span-2" : "relative hidden sm:block"}>
            <Image src={src} alt="" fill sizes={i === 0 ? "(min-width:640px) 50vw, 100vw" : "25vw"} className="object-cover" priority={i === 0} />
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-10 border-b border-line-soft pb-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <p className="max-w-[68ch] text-base leading-relaxed text-body">{hotel.description}</p>
          {hotel.amenities.length > 0 && (
            <>
              <h2 className="mt-8 text-[1.375rem] font-semibold">What the hotel offers</h2>
              <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
                {hotel.amenities.map((a) => (
                  <li key={a} className="border-b border-line-soft py-3 text-base text-ink">
                    {a}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div>
          <h2 className="text-base font-semibold">Partner rates per night</h2>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {rooms.map((r) => (
                <tr key={r.value} className="border-b border-line-soft">
                  <td className="py-2.5 text-ink">
                    {r.label} <span className="text-muted">· {r.capacity} max</span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{r.available ? r.rate : <span className="text-muted">On request</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-10">
        <BookingRequestForm
          productType="HOTEL"
          productSlug={hotel.slug}
          productName={hotel.name.trim()}
          rooms={rooms}
          bounds={bounds}
          currency={hotel.currency}
          available={availableByCurrency(wallets)}
          action={requestBookingAction}
          preview={previewQuoteAction}
        />
      </div>
    </>
  );
}
