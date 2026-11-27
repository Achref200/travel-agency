import "server-only";
import { prisma } from "@/lib/prisma";
import { localize, type Localized } from "@/lib/utils";
import { roomPrice, ROOM_TYPES, type RoomType } from "@/data/hotels";
import { toCents } from "@/server/money";

/**
 * Pricing reads go straight to the database, never through the 5-minute
 * public content cache: when Marwen changes a rate, the next quote must use
 * it. Partner traffic is small, so this costs nothing noticeable.
 */

export const ROOM_CAPACITY: Record<RoomType, number> = { single: 1, couple: 2, triple: 3, quadruple: 4 };

export type CatalogHotel = {
  slug: string;
  name: string;
  location: string;
  description: string;
  image: string;
  images: string[];
  stars: number;
  amenities: string[];
  /** Nightly rate per room type, in cents. 0 = not sold online. */
  rates: Record<RoomType, number>;
};

export type CatalogTour = {
  slug: string;
  name: string;
  summary: string;
  description: string;
  category: string;
  image: string;
  durationHours: number;
  highlights: string[];
  priceCents: number;
  priceType: "person" | "group";
};

const loc = (v: unknown, locale: string) => localize(v as Localized, locale);
const locList = (v: unknown, locale: string) => (Array.isArray(v) ? (v as Localized[]).map((x) => localize(x, locale)) : []);
const imageList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

export async function listCatalogHotels(locale = "en"): Promise<CatalogHotel[]> {
  const rows = await prisma.hotel.findMany({ where: { published: true }, orderBy: { order: "asc" } });
  return rows.map((h) => ({
    slug: h.slug,
    name: loc(h.name, locale).trim(),
    location: h.location,
    description: loc(h.description, locale),
    image: h.image,
    images: imageList(h.images),
    stars: h.stars,
    amenities: locList(h.amenities, locale),
    rates: Object.fromEntries(ROOM_TYPES.map((t) => [t, toCents(roomPrice(h, t))])) as Record<RoomType, number>,
  }));
}

export async function getCatalogHotel(slug: string, locale = "en"): Promise<CatalogHotel | null> {
  return (await listCatalogHotels(locale)).find((h) => h.slug === slug) ?? null;
}

export async function listCatalogTours(locale = "en"): Promise<CatalogTour[]> {
  const rows = await prisma.tour.findMany({ where: { published: true }, orderBy: { order: "asc" } });
  return rows.map((t) => ({
    slug: t.slug,
    name: loc(t.title, locale).trim(),
    summary: loc(t.summary, locale),
    description: loc(t.description, locale),
    category: loc(t.category, locale),
    image: t.image,
    durationHours: t.durationHours,
    highlights: locList(t.highlights, locale),
    priceCents: toCents(t.price),
    priceType: t.priceType === "group" ? "group" : "person",
  }));
}

export async function getCatalogTour(slug: string, locale = "en"): Promise<CatalogTour | null> {
  return (await listCatalogTours(locale)).find((t) => t.slug === slug) ?? null;
}
