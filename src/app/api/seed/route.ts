import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { CONTENT_TAG } from "@/lib/content";
import { getBackOffice } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { seedDatabase } from "@/server/seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Fill an empty, already-migrated database with baseline content and the
 * first admin. Tables come from `prisma migrate deploy` (see DEPLOY.md), never
 * from this endpoint.
 *
 * Accepts a logged-in admin or the SEED_SECRET bearer token. Without
 * SEED_SECRET it is closed to anonymous callers, so a misconfigured deploy
 * fails shut rather than open.
 */
async function authorize(req: Request): Promise<boolean> {
  // Seeding creates the first admin: only an admin (not staff) may run it.
  if (can(await getBackOffice(), "team.manage")) return true;
  const secret = process.env.SEED_SECRET;
  if (!secret) return false;
  const offered = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  const expected = Buffer.from(secret);
  return offered.length === expected.length && timingSafeEqual(offered, expected);
}

export async function POST(req: Request) {
  if (!(await authorize(req))) {
    return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
  }
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  try {
    const report = await seedDatabase(prisma, email && password ? { email, password } : null);
    revalidateTag(CONTENT_TAG, { expire: 0 });
    return NextResponse.json({ success: true, ...report });
  } catch (error) {
    console.error("seed_failed", error);
    return NextResponse.json({ success: false, error: "seed_failed" }, { status: 500 });
  }
}
