import { prisma } from "@/lib/prisma";
import { addDays, businessToday, formatDateOnly } from "@/server/availability";
import { partnerCode } from "@/server/codes";
import { hashPassword } from "@/server/auth/password";
import { recordManualEntry } from "@/server/ledger";
import { seedDatabase } from "@/server/seed";
import type { Actor } from "@/server/auth/permissions";

export { prisma };

/** Wipe operational data between files; keep seeded catalogue + settings. */
export async function resetOperationalData() {
  await prisma.voucher.deleteMany();
  await prisma.ledgerEntry.updateMany({ data: { reversesId: null } });
  await prisma.ledgerEntry.deleteMany();
  await prisma.partnerBooking.deleteMany();
  await prisma.partnerApplication.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.emailLog.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.blackoutPeriod.deleteMany();
  await seedDatabase(prisma, null);
  await ensureCatalogFixtures();
}

const L = (en: string) => ({ en, fr: en, tr: en, ar: en });

/**
 * The catalogue the tests book against. Created here (not by the seed, which
 * deliberately inserts no content) so the suite runs on an empty database in
 * CI exactly as it does locally. Prices are the ones the assertions expect.
 */
export async function ensureCatalogFixtures() {
  await prisma.hotel.upsert({
    where: { slug: "bosphorus-palace-hotel" },
    update: { priceSingle: 90, priceCouple: 130, priceTriple: 170, priceQuadruple: 210, currency: "TND", published: true },
    create: {
      slug: "bosphorus-palace-hotel",
      name: L("Bosphorus Palace Hotel"),
      location: "Beşiktaş",
      description: L("Test hotel"),
      image: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      images: [],
      amenities: [L("Breakfast")],
      priceSingle: 90,
      priceCouple: 130,
      priceTriple: 170,
      priceQuadruple: 210,
      stars: 5,
    },
  });
  const tours = [
    { slug: "bosphorus-dinner-cruise", title: "Bosphorus Dinner Cruise", price: 50, priceType: "person" },
    { slug: "istanbul-8-hour-tour-with-driver", title: "8-Hour Istanbul Tour", price: 150, priceType: "group" },
  ];
  for (const t of tours) {
    await prisma.tour.upsert({
      where: { slug: t.slug },
      update: { price: t.price, priceType: t.priceType, currency: "TND", published: true },
      create: {
        slug: t.slug,
        title: L(t.title),
        summary: L("Test"),
        description: L("Test"),
        category: L("Tour"),
        highlights: [],
        price: t.price,
        priceType: t.priceType,
        durationHours: 3,
        image: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      },
    });
  }
  await prisma.route.upsert({
    where: { id: "route-ist-taksim" },
    update: { price: 45, currency: "TND", published: true },
    create: { id: "route-ist-taksim", fromLabel: "Istanbul Airport (IST)", toLabel: "Taksim", price: 45, category: "airport" },
  });
  const vehicles = [
    { slug: "test-sedan", name: "Sedan", passengers: 3, luggage: 3 },
    { slug: "test-van", name: "Van", passengers: 7, luggage: 8 },
  ];
  for (const v of vehicles) {
    await prisma.vehicle.upsert({
      where: { slug: v.slug },
      update: { passengers: v.passengers, luggage: v.luggage, published: true },
      create: { ...v, className: L("Standard"), image: "https://res.cloudinary.com/demo/image/upload/sample.jpg", features: [] },
    });
  }
}

export async function makeAdmin(email = "ops@marwen.test"): Promise<Actor> {
  const user = await prisma.user.create({
    data: { email, name: "Ops", role: "ADMIN", passwordHash: hashPassword("Admin pass 2027") },
  });
  return { userId: user.id, sessionId: "test", role: "ADMIN", email, name: "Ops", partnerId: null, partnerCode: null, companyName: null, theme: "LIGHT", locale: "en" };
}

export async function makePartner(name: string, depositCents: number, admin: Actor): Promise<Actor> {
  const email = `${name.toLowerCase().replace(/\W/g, "")}@partner.test`;
  const user = await prisma.user.create({
    data: { email, name, role: "PARTNER", passwordHash: hashPassword("Partner pass 2027") },
  });
  const partner = await prisma.partner.create({
    data: { userId: user.id, code: partnerCode(), companyName: `${name} Travel`, contactName: name, phone: "+21600000000", country: "Tunisia", city: "Tunis", businessType: "travel_agency" },
  });
  if (depositCents > 0) {
    await recordManualEntry(admin, partner.id, { type: "DEPOSIT", amountCents: depositCents, description: "Opening deposit", externalRef: "BANK-1" });
  }
  return { userId: user.id, sessionId: "test", role: "PARTNER", email, name, partnerId: partner.id, partnerCode: partner.code, companyName: partner.companyName, theme: "LIGHT", locale: "en" };
}

/** A date `n` days from today (Istanbul), as YYYY-MM-DD. */
export const inDays = (n: number) => formatDateOnly(addDays(businessToday(), n));

/** Avoid the recurring New Year blackout when a test needs open dates. */
export async function clearBlackouts() {
  await prisma.blackoutPeriod.deleteMany();
}

/** Pull the first link with `param=` out of the latest logged email. */
export async function linkFromLatestEmail(to: string, template: string, param: string): Promise<string> {
  const mail = await prisma.emailLog.findFirstOrThrow({ where: { to, template }, orderBy: { createdAt: "desc" } });
  const match = new RegExp(`${param}=([A-Za-z0-9_%-]+)`).exec(mail.previewHtml ?? "");
  if (!match) throw new Error(`No ${param} link in ${template}`);
  return decodeURIComponent(match[1]);
}

/** Hotel booking input on open dates (bosphorus-palace-hotel, double at €130/night). */
export const hotelRequest = (overrides: Record<string, unknown> = {}) => ({
  productType: "HOTEL" as const,
  productSlug: "bosphorus-palace-hotel",
  roomType: "couple" as const,
  rooms: 1,
  startDate: inDays(10),
  endDate: inDays(13),
  adults: 2,
  children: 0,
  leadGuestName: "Mohamed Ben Salah",
  ...overrides,
});
