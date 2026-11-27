import type { PrismaClient } from "@prisma/client";
import { tours } from "@/data/tours";
import { routes } from "@/data/locations";
import { vehicles } from "@/data/vehicles";
import { faqItems } from "@/data/faq";
import { galleryImages } from "@/data/gallery";
import { team, milestones } from "@/data/about";
import { hotels } from "@/data/hotels";
import { testimonials } from "@/data/testimonials";
import { hashPassword } from "@/server/auth/password";

/**
 * The one seeding routine, used by `npm run db:seed` and `POST /api/seed`.
 * It never creates tables (that is `prisma migrate deploy`'s job) and is
 * idempotent: content only goes into empty tables, the admin is created only
 * when missing — re-running it can never reset a password or duplicate data.
 *
 * Deliberately free of `server-only` so the CLI can import it.
 */
export type SeedReport = { created: string[]; adminCreated: boolean };

export async function seedDatabase(
  db: PrismaClient,
  admin: { email: string; password: string } | null,
): Promise<SeedReport> {
  const created: string[] = [];
  const fillIfEmpty = async (name: string, count: () => Promise<number>, fill: () => Promise<unknown>) => {
    if ((await count()) === 0) {
      await fill();
      created.push(name);
    }
  };

  await fillIfEmpty("tours", () => db.tour.count(), () =>
    db.tour.createMany({ data: tours.map((t, i) => ({ ...t, order: i, bestSeller: t.bestSeller ?? false })) }),
  );
  await fillIfEmpty("routes", () => db.route.count(), () =>
    db.route.createMany({ data: routes.map((r, i) => ({ fromLabel: r.from, toLabel: r.to, price: r.price, category: r.category, order: i })) }),
  );
  await fillIfEmpty("vehicles", () => db.vehicle.count(), () =>
    db.vehicle.createMany({ data: vehicles.map((v, i) => ({ ...v, order: i })) }),
  );
  await fillIfEmpty("faq", () => db.faqItem.count(), () =>
    db.faqItem.createMany({ data: faqItems.map((f, i) => ({ ...f, order: i })) }),
  );
  await fillIfEmpty("gallery", () => db.galleryImage.count(), () =>
    db.galleryImage.createMany({ data: galleryImages.map((g, i) => ({ ...g, wide: g.wide ?? false, tall: g.tall ?? false, order: i })) }),
  );
  await fillIfEmpty("team", () => db.teamMember.count(), () =>
    db.teamMember.createMany({ data: team.map((m, i) => ({ ...m, order: i })) }),
  );
  await fillIfEmpty("milestones", () => db.milestone.count(), () =>
    db.milestone.createMany({ data: milestones.map((m, i) => ({ ...m, order: i })) }),
  );
  // `address` is omitted rather than passed as null — Prisma requires DbNull
  // for nullable Json, and leaving it out yields the same NULL.
  await fillIfEmpty("hotels", () => db.hotel.count(), () =>
    db.hotel.createMany({ data: hotels.map(({ address: _address, ...h }, i) => ({ ...h, order: i })) }),
  );
  await fillIfEmpty("testimonials", () => db.testimonial.count(), () =>
    db.testimonial.createMany({ data: testimonials.map((tm, i) => ({ ...tm, order: i })) }),
  );

  // Booking rules: rolling 90-day window, New Year peak closed every year.
  await fillIfEmpty("booking window", () => db.setting.count({ where: { key: "booking.windowDays" } }), () =>
    db.setting.create({ data: { key: "booking.windowDays", value: 90 } }),
  );
  await fillIfEmpty("blackout periods", () => db.blackoutPeriod.count(), () =>
    db.blackoutPeriod.create({
      data: {
        label: "New Year peak",
        startDate: new Date("2026-12-28T00:00:00.000Z"),
        endDate: new Date("2027-01-02T00:00:00.000Z"),
        recurring: true,
      },
    }),
  );

  let adminCreated = false;
  if (admin) {
    const email = admin.email.trim().toLowerCase();
    if (!(await db.user.findUnique({ where: { email } }))) {
      await db.user.create({
        data: { email, name: "Administrator", role: "ADMIN", passwordHash: hashPassword(admin.password), passwordChangedAt: new Date() },
      });
      adminCreated = true;
    }
  }
  return { created, adminCreated };
}
