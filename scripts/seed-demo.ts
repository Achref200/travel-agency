/**
 * Demo data for local / pre-prod review — never production.
 *
 *   npm run db:demo
 *
 * Goes through the real domain functions (same validation, ledger, voucher
 * and email code as the app), so the demo shows exactly what partners and
 * staff will see:
 *  - a partner "Achref Voyages" who deposited €5,000, with one confirmed
 *    reservation (voucher issued) and one waiting for a decision;
 *  - an application waiting for review.
 * Idempotent: does nothing if the demo partner already exists.
 */
import { prisma } from "@/lib/prisma";
import { addDays, businessToday, formatDateOnly } from "@/server/availability";
import { partnerCode } from "@/server/codes";
import { hashPassword } from "@/server/auth/password";
import { approveBooking, requestBooking } from "@/server/bookings";
import { recordManualEntry } from "@/server/ledger";
import type { Actor } from "@/server/auth/permissions";

const DEMO_EMAIL = "achref@demo.marwen.local";
const DEMO_PASSWORD = "Partner demo 2027";

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) && process.env.ALLOW_DEMO_SEED !== "preprod") {
    throw new Error(`Refusing to seed demo data into ${url.hostname}. For pre-prod set ALLOW_DEMO_SEED=preprod.`);
  }
  if (await prisma.user.findUnique({ where: { email: DEMO_EMAIL } })) {
    console.log("· demo data already present");
    return;
  }

  const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" } });
  if (!adminUser) throw new Error("Create the admin first (npm run db:seed).");
  const admin: Actor = { userId: adminUser.id, sessionId: "demo-seed", role: "ADMIN", email: adminUser.email, name: adminUser.name, partnerId: null, partnerCode: null, companyName: null, theme: "SYSTEM", locale: "en" };

  const [hotel, tour] = await Promise.all([
    prisma.hotel.findFirst({ where: { published: true, priceCouple: { gt: 0 } }, orderBy: { order: "asc" } }),
    prisma.tour.findFirst({ where: { published: true, price: { gt: 0 } }, orderBy: { order: "asc" } }),
  ]);
  if (!hotel || !tour) throw new Error("Import content first (npm run db:import-live -- --yes).");

  const user = await prisma.user.create({
    data: { email: DEMO_EMAIL, name: "Achref Ben Ali", role: "PARTNER", passwordHash: hashPassword(DEMO_PASSWORD), passwordChangedAt: new Date() },
  });
  const partner = await prisma.partner.create({
    data: { userId: user.id, code: partnerCode(), companyName: "Achref Voyages", contactName: "Achref Ben Ali", phone: "+216 20 000 000", country: "Tunisia", city: "Sousse", businessType: "travel_agency" },
  });
  const achref: Actor = { userId: user.id, sessionId: "demo-seed", role: "PARTNER", email: DEMO_EMAIL, name: user.name, partnerId: partner.id, partnerCode: partner.code, companyName: partner.companyName, theme: "SYSTEM", locale: "en" };

  await recordManualEntry(admin, partner.id, { type: "DEPOSIT", amountCents: 500_000, description: "Bank transfer received", externalRef: "TRF-2026-0001" });

  // Pick open dates: skip forward past any closed night.
  const today = businessToday();
  const stay = (offset: number, nights: number) => ({ startDate: formatDateOnly(addDays(today, offset)), endDate: formatDateOnly(addDays(today, offset + nights)) });

  const confirmed = await requestBooking(achref, {
    productType: "HOTEL", productSlug: hotel.slug, roomType: "couple", rooms: 1, adults: 2, children: 0,
    leadGuestName: "Mohamed Trabelsi", leadGuestPhone: "+216 22 111 222", notes: "Late arrival around 23:00.",
    ...stay(5, 4),
  });
  await approveBooking(admin, confirmed.reference);

  await requestBooking(achref, {
    productType: "TOUR", productSlug: tour.slug, adults: 4, children: 1,
    leadGuestName: "Salma Ben Youssef", startDate: formatDateOnly(addDays(today, 9)),
  });

  await prisma.partnerApplication.create({
    data: {
      status: "PENDING_REVIEW", fullName: "Yassine Haddad", companyName: "Yasmine Travel", email: "yassine@yasmine-travel.example",
      phone: "+216 50 123 456", country: "Tunisia", city: "Tunis", businessType: "travel_agency", monthlyVolume: "5k_20k",
      message: "We send around 40 families a month to Istanbul and want to book hotels directly.", emailVerifiedAt: new Date(), locale: "fr",
    },
  });

  console.log(`✓ demo partner: ${DEMO_EMAIL} / ${DEMO_PASSWORD}  (${partner.code}, €5,000 deposited)`);
  console.log(`✓ confirmed reservation ${confirmed.reference} with voucher, one request waiting, one application to review`);
}

main()
  .catch((error) => {
    console.error(`✗ ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
