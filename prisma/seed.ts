/**
 * Seed the configured database:  npm run db:seed
 *
 * Tables must exist first (npx prisma migrate deploy). Idempotent — see
 * src/server/seed.ts. The admin is created from ADMIN_EMAIL / ADMIN_PASSWORD
 * only if it does not exist yet; use `npm run db:admin` to reset a password.
 */
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../src/server/seed";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const report = await seedDatabase(prisma, email && password ? { email, password } : null);
  console.log(`✓ seeded: ${report.created.join(", ") || "nothing (already populated)"}`);
  console.log(report.adminCreated ? `✓ admin created: ${email}` : "· admin unchanged");
  if (!email || !password) console.warn("! ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin created");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
