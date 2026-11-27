import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSession, hashPassword } from "@/lib/auth";
import { CONTENT_TAG } from "@/lib/content";
import { CREATE_TABLES_SQL } from "@/lib/db/bootstrap-sql";
import { tours } from "@/data/tours";
import { routes } from "@/data/locations";
import { vehicles } from "@/data/vehicles";
import { faqItems } from "@/data/faq";
import { galleryImages } from "@/data/gallery";
import { team, milestones } from "@/data/about";
import { hotels } from "@/data/hotels";
import { testimonials } from "@/data/testimonials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Bootstrap endpoint. Runs before an admin account exists, so it cannot rely on
 * a session alone — it accepts either a logged-in admin or the SEED_SECRET
 * bearer token. Without SEED_SECRET set it is closed to anonymous callers
 * entirely, so a misconfigured deploy fails shut rather than open.
 */
async function authorize(req: Request): Promise<boolean> {
  if (await getSession()) return true;

  const secret = process.env.SEED_SECRET;
  if (!secret) return false;

  const offered = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(offered);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!(await authorize(req))) {
    return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "ADMIN_EMAIL and ADMIN_PASSWORD must be set" },
      { status: 500 },
    );
  }

  try {
    // 1. Auto-create all database tables if they do not exist yet
    for (const sql of CREATE_TABLES_SQL) {
      await prisma.$executeRawUnsafe(sql);
    }

    // Only create the admin account — never silently reset an existing
    // password, so re-running this endpoint cannot lock the owner out.
    await prisma.adminUser.upsert({
      where: { email },
      update: {},
      create: { email, name: "Administrator", passwordHash: hashPassword(password) },
    });

    if ((await prisma.tour.count()) === 0) {
      await prisma.tour.createMany({ data: tours.map((t, i) => ({ ...t, order: i, bestSeller: t.bestSeller ?? false })) });
    }
    if ((await prisma.route.count()) === 0) {
      await prisma.route.createMany({ data: routes.map((r, i) => ({ fromLabel: r.from, toLabel: r.to, price: r.price, category: r.category, order: i })) });
    }
    if ((await prisma.vehicle.count()) === 0) {
      await prisma.vehicle.createMany({ data: vehicles.map((v, i) => ({ ...v, order: i })) });
    }
    if ((await prisma.faqItem.count()) === 0) {
      await prisma.faqItem.createMany({ data: faqItems.map((f, i) => ({ ...f, order: i })) });
    }
    if ((await prisma.galleryImage.count()) === 0) {
      await prisma.galleryImage.createMany({ data: galleryImages.map((g, i) => ({ ...g, wide: g.wide ?? false, tall: g.tall ?? false, order: i })) });
    }
    if ((await prisma.teamMember.count()) === 0) {
      await prisma.teamMember.createMany({ data: team.map((m, i) => ({ ...m, order: i })) });
    }
    if ((await prisma.milestone.count()) === 0) {
      await prisma.milestone.createMany({ data: milestones.map((m, i) => ({ ...m, order: i })) });
    }
    if ((await prisma.hotel.count()) === 0) {
      // `address` is omitted rather than passed as null — Prisma requires
      // DbNull for nullable Json, and leaving it out yields the same NULL.
      await prisma.hotel.createMany({
        data: hotels.map(({ address: _address, ...h }, i) => ({ ...h, order: i })),
      });
    }
    if ((await prisma.testimonial.count()) === 0) {
      await prisma.testimonial.createMany({ data: testimonials.map((tm, i) => ({ ...tm, order: i })) });
    }

    // expire: 0 purges immediately; updateTag is Server-Action-only.
    revalidateTag(CONTENT_TAG, { expire: 0 });
    return NextResponse.json({ success: true, message: "Database seeded successfully!" });
  } catch (error) {
    console.error("seed_failed", error);
    return NextResponse.json({ success: false, error: "seed_failed" }, { status: 500 });
  }
}
