import "server-only";
import { prisma } from "@/lib/prisma";
import { localize, type Localized } from "@/lib/utils";
import { can, type Actor } from "@/server/auth/permissions";
import { formatDateOnly } from "@/server/availability";

export type SearchHit = { group: string; title: string; subtitle?: string; href: string };

/**
 * Global search (⌘K). Every group is filtered by what the actor may see:
 * partners only ever get their own reservations and the catalogue; the back
 * office gets partners, reservations, vouchers and applications.
 * Each query is capped, so a short term cannot load whole tables.
 */
export async function globalSearch(actor: Actor, rawQuery: string): Promise<SearchHit[]> {
  const q = rawQuery.trim().slice(0, 80);
  if (q.length < 2) return [];
  const upper = q.toUpperCase();
  const take = 5;
  const hits: SearchHit[] = [];
  const isPartner = actor.role === "PARTNER";
  const base = isPartner ? "/partner" : "/admin";

  const bookings = await prisma.partnerBooking.findMany({
    where: {
      ...(isPartner ? { partnerId: actor.partnerId ?? "-" } : {}),
      OR: [
        { reference: { contains: upper } },
        { leadGuestName: { contains: q } },
        { productName: { contains: q } },
        ...(isPartner ? [] : [{ partner: { companyName: { contains: q } } }, { partner: { code: { contains: upper } } }]),
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
    include: { partner: { select: { companyName: true } } },
  });
  for (const b of bookings) {
    hits.push({
      group: "Reservations",
      title: `${b.reference} · ${b.leadGuestName}`,
      subtitle: `${b.productName} · ${formatDateOnly(b.startDate)}${isPartner ? "" : ` · ${b.partner.companyName}`}`,
      href: `${base}/${isPartner ? "bookings" : "reservations"}/${b.reference}`,
    });
  }

  if (!isPartner && can(actor, "partners.read")) {
    const [partners, vouchers, applications] = await Promise.all([
      prisma.partner.findMany({
        where: { OR: [{ companyName: { contains: q } }, { contactName: { contains: q } }, { code: { contains: upper } }, { user: { email: { contains: q } } }] },
        take,
        include: { user: { select: { email: true } } },
      }),
      prisma.voucher.findMany({
        where: { code: { contains: upper } },
        take,
        include: { booking: { select: { leadGuestName: true, productName: true } } },
      }),
      prisma.partnerApplication.findMany({
        where: { OR: [{ companyName: { contains: q } }, { email: { contains: q } }, { fullName: { contains: q } }] },
        orderBy: { createdAt: "desc" },
        take,
      }),
    ]);
    for (const p of partners) hits.push({ group: "Partners", title: p.companyName, subtitle: `${p.code} · ${p.user.email}`, href: `/admin/partners/${p.id}` });
    for (const v of vouchers) hits.push({ group: "Vouchers", title: v.code, subtitle: `${v.booking.leadGuestName} · ${v.booking.productName}`, href: `/admin/vouchers/verify?code=${v.code}` });
    for (const a of applications) hits.push({ group: "Applications", title: a.companyName, subtitle: `${a.fullName} · ${a.email}`, href: `/admin/partners/applications/${a.id}` });
  }

  // Catalogue: names are localized JSON, so match in memory over the (small) published lists.
  const term = q.toLowerCase();
  const [hotels, tours] = await Promise.all([
    prisma.hotel.findMany({ where: { published: true }, select: { slug: true, name: true, location: true, stars: true } }),
    prisma.tour.findMany({ where: { published: true }, select: { slug: true, title: true, category: true } }),
  ]);
  const hotelHits = hotels
    .filter((h) => localize(h.name as Localized, "en").toLowerCase().includes(term) || h.location.toLowerCase().includes(term))
    .slice(0, take);
  for (const h of hotelHits) {
    hits.push({
      group: "Hotels",
      title: localize(h.name as Localized, "en").trim(),
      subtitle: `${h.location}${h.stars ? ` · ${h.stars}★` : ""}`,
      href: isPartner ? `/partner/catalog/hotels/${h.slug}` : `/admin/hotels`,
    });
  }
  const tourHits = tours.filter((t) => localize(t.title as Localized, "en").toLowerCase().includes(term)).slice(0, take);
  for (const t of tourHits) {
    hits.push({
      group: "Experiences",
      title: localize(t.title as Localized, "en").trim(),
      subtitle: localize(t.category as Localized, "en"),
      href: isPartner ? `/partner/catalog/experiences/${t.slug}` : `/admin/tours`,
    });
  }
  return hits;
}
