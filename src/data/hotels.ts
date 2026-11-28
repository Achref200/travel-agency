import type { Localized } from "@/lib/utils";

/** The four bookable room types, in display order. */
export type RoomType = "single" | "couple" | "triple" | "quadruple";
export const ROOM_TYPES: RoomType[] = ["single", "couple", "triple", "quadruple"];

/** Structured hotel address. All parts optional — admins fill what they know. */
export type HotelAddress = {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  lat?: string;
  lng?: string;
};

/** Human-readable one-line address, skipping the parts left blank. */
export function formatAddress(address?: HotelAddress | null): string {
  if (!address) return "";
  return [address.street, address.city, address.state, address.zip, address.country]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

/** Google Maps link — precise pin when coordinates exist, else a text search. */
export function mapsUrl(address?: HotelAddress | null, fallback?: string): string | null {
  const lat = address?.lat?.trim();
  const lng = address?.lng?.trim();
  if (lat && lng) return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const query = formatAddress(address) || fallback?.trim();
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

export type Hotel = {
  slug: string;
  name: Localized;
  location: string;
  description: Localized;
  image: string;
  /** Gallery photos shown on the detail page, in admin-defined order. */
  images: string[];
  address: HotelAddress | null;
  amenities: Localized[];
  priceSingle: number;
  priceCouple: number;
  priceTriple: number;
  priceQuadruple: number;
  stars: number;
};

type RoomPrices = Pick<
  Hotel,
  "priceSingle" | "priceCouple" | "priceTriple" | "priceQuadruple"
>;

/** Nightly price for a given room type. */
export function roomPrice(hotel: RoomPrices, room: RoomType): number {
  switch (room) {
    case "single":
      return hotel.priceSingle;
    case "couple":
      return hotel.priceCouple;
    case "triple":
      return hotel.priceTriple;
    case "quadruple":
      return hotel.priceQuadruple;
  }
}
