import type { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/server/auth/password";

/**
 * The one seeding routine, used by `npm run db:seed` and `POST /api/seed`.
 *
 * It creates what the platform needs to run — booking rules and the first
 * admin — and nothing else. Website content (hotels, experiences, FAQ…) is
 * real data managed in the admin, or copied from the live site locally with
 * `npm run db:import-live`; there is no template content to seed, so a new
 * environment can never show placeholder hotels or stock photos.
 *
 * Idempotent: settings are only created when missing and an existing admin is
 * never touched, so re-running it can never reset a password.
 * Deliberately free of `server-only` so the CLI can import it.
 */
export type SeedReport = { created: string[]; adminCreated: boolean };

export async function seedDatabase(db: PrismaClient, admin: { email: string; password: string } | null): Promise<SeedReport> {
  const created: string[] = [];

  if ((await db.setting.count({ where: { key: "booking.windowDays" } })) === 0) {
    await db.setting.create({ data: { key: "booking.windowDays", value: 90 } });
    created.push("booking window (90 days)");
  }
  if ((await db.blackoutPeriod.count()) === 0) {
    await db.blackoutPeriod.create({
      data: { label: "New Year peak", startDate: new Date("2026-12-28T00:00:00.000Z"), endDate: new Date("2027-01-02T00:00:00.000Z"), recurring: true },
    });
    created.push("closed period 28 Dec – 2 Jan");
  }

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
