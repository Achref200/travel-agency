/**
 * Load a production dump into the LOCAL database and upgrade it to the
 * current schema — a full dress rehearsal of the production migration.
 *
 *   npm run db:import-dump -- C:\path\to\marwen-prod.sql --yes
 *
 * Steps: recreate the local database → import the dump → mark the baseline
 * migration as applied (production predates the migration history) →
 * `prisma migrate deploy` (runs every newer migration, exactly as production
 * will) → seed missing settings and the local admin from .env.
 *
 * Safety: refuses to run unless DATABASE_URL points at localhost / 127.0.0.1.
 * The dump contains customer personal data: keep it outside the repository.
 */
import { spawn, execFileSync } from "node:child_process";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../src/server/seed";

const [, , dumpPath, ...flags] = process.argv;
const raw = process.env.DATABASE_URL;

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!dumpPath || !existsSync(dumpPath)) fail("Usage: npm run db:import-dump -- <dump.sql> --yes");
if (!raw) fail("DATABASE_URL is not set (.env).");
const url = new URL(raw);
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  fail(`DATABASE_URL points at ${url.hostname}. This script only ever writes to a local database.`);
}
const database = url.pathname.slice(1);
if (!flags.includes("--yes")) fail(`This replaces the local database "${database}". Re-run with --yes to confirm.`);

const client =
  process.env.MARIADB_CLIENT ??
  ["C:\\Program Files\\MariaDB 12.3\\bin\\mariadb.exe", "/usr/bin/mariadb", "/usr/bin/mysql"].find((p) => existsSync(p)) ??
  "mysql";
const auth = [`-h${url.hostname}`, `-P${url.port || "3306"}`, `-u${decodeURIComponent(url.username)}`];
const env = { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) };

function sql(statement: string) {
  execFileSync(client, [...auth, "-e", statement], { env, stdio: "inherit" });
}

async function importDump() {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(client, [...auth, "--default-character-set=utf8mb4", database], { env, stdio: ["pipe", "inherit", "inherit"] });
    createReadStream(dumpPath).pipe(child.stdin);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`import exited with ${code}`))));
  });
}

function prisma(...args: string[]) {
  const cli = createRequire(import.meta.url).resolve("prisma/build/index.js");
  execFileSync(process.execPath, [cli, ...args], { stdio: "inherit", env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: "1" } });
}

async function main() {
  console.log(`→ Recreating local database "${database}"`);
  sql(`DROP DATABASE IF EXISTS \`${database}\`; CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);

  console.log(`→ Importing ${dumpPath} (${(statSync(dumpPath).size / 1024 / 1024).toFixed(1)} MB)`);
  await importDump();

  const db = new PrismaClient();
  const tables = await db.$queryRaw<{ name: string }[]>`SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()`;
  const names = new Set(tables.map((t) => t.name));
  await db.$disconnect();

  if (!names.has("_prisma_migrations")) {
    if (!names.has("AdminUser") || !names.has("Hotel")) {
      fail(`The dump does not look like the Marwen production schema (tables: ${[...names].join(", ") || "none"}).`);
    }
    console.log("→ Production predates migrations: marking 0_init as applied");
    prisma("migrate", "resolve", "--applied", "0_init");
  }

  console.log("→ Applying newer migrations (the same step production will run)");
  prisma("migrate", "deploy");

  const seeded = new PrismaClient();
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const report = await seedDatabase(seeded, email && password ? { email, password } : null);
  const counts = {
    admins: await seeded.user.count({ where: { role: "ADMIN" } }),
    hotels: await seeded.hotel.count(),
    tours: await seeded.tour.count(),
    websiteBookings: await seeded.booking.count(),
    messages: await seeded.contactMessage.count(),
  };
  await seeded.$disconnect();

  console.log(`✓ Seeded what was missing: ${report.created.join(", ") || "nothing"}`);
  console.log(`✓ Local copy ready:`, counts);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
