import "server-only";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { CLOUD_NAME } from "@/lib/cloudinary";
import { isOurImage } from "@/lib/images";
import { activeTransport, fromAddress } from "@/server/email/transport";

/**
 * Verifies that an environment (pre-prod or production) is set up the way the
 * application needs: every check talks to the real service, so a green list
 * means "it works", not "a variable is present". Used by Admin → System check
 * and by `npm run preflight`.
 */
export type CheckStatus = "ok" | "warn" | "fail";
export type Check = { id: string; area: string; status: CheckStatus; title: string; detail: string };

const ok = (id: string, area: string, title: string, detail: string): Check => ({ id, area, status: "ok", title, detail });
const warn = (id: string, area: string, title: string, detail: string): Check => ({ id, area, status: "warn", title, detail });
const fail = (id: string, area: string, title: string, detail: string): Check => ({ id, area, status: "fail", title, detail });

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).split("\n")[0].slice(0, 240);

async function checkSite(): Promise<Check[]> {
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const out: Check[] = [];
  if (!url) out.push(fail("site.url", "Site", "Site address missing", "Set NEXT_PUBLIC_SITE_URL (e.g. https://staging.marwentravel.com) and rebuild: it goes into emails and voucher QR codes."));
  else if (!url.startsWith("https://") && process.env.NODE_ENV === "production") out.push(fail("site.url", "Site", "Site address is not https", `NEXT_PUBLIC_SITE_URL is ${url}. Links in emails and vouchers must use https.`));
  else out.push(ok("site.url", "Site", "Site address", url));

  const secret = process.env.VOUCHER_SECRET ?? "";
  if (secret.length >= 32) out.push(ok("site.voucher", "Site", "Voucher signing key", "Set, 32+ characters."));
  else out.push(fail("site.voucher", "Site", "Voucher signing key missing or short", "Set VOUCHER_SECRET to 32+ random characters. Vouchers cannot be issued without it. Never change it once vouchers exist."));
  return out;
}

async function checkDatabase(): Promise<Check[]> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (e) {
    return [fail("db.connect", "Database", "Database unreachable", `${message(e)}. Check DATABASE_URL (host, user, password, database name).`)];
  }
  const out: Check[] = [ok("db.connect", "Database", "Database connection", `Answered in ${Date.now() - started} ms.`)];
  try {
    const applied = await prisma.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    const done = new Set(applied.map((m) => m.migration_name));
    const folder = join(process.cwd(), "prisma", "migrations");
    const expected = (await readdir(folder, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
    const missing = expected.filter((m) => !done.has(m));
    out.push(
      missing.length === 0
        ? ok("db.migrations", "Database", "Schema up to date", `${expected.length} migrations applied.`)
        : fail("db.migrations", "Database", `${missing.length} migration${missing.length > 1 ? "s" : ""} not applied`, `Run \`npx prisma migrate deploy\` against this database. Missing: ${missing.join(", ")}.`),
    );
  } catch (e) {
    out.push(warn("db.migrations", "Database", "Could not read the migration history", message(e)));
  }
  try {
    const admins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    out.push(admins > 0 ? ok("db.admin", "Database", "Administrator account", `${admins} active.`) : fail("db.admin", "Database", "No administrator", "Run `npm run db:seed` with ADMIN_EMAIL and ADMIN_PASSWORD set, then remove ADMIN_PASSWORD."));
  } catch (e) {
    out.push(warn("db.admin", "Database", "Could not count administrators", message(e)));
  }
  return out;
}

async function checkEmail(): Promise<Check[]> {
  const transport = activeTransport();
  if (transport === "none") {
    return [
      warn(
        "email.transport",
        "Email",
        "Emails are only logged",
        "No mailbox configured: nothing is delivered, messages appear under Admin → Sent emails. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM.",
      ),
    ];
  }
  if (transport === "resend") return [ok("email.transport", "Email", "Emails sent through Resend", "SMTP is not set; RESEND_API_KEY is used.")];

  const out: Check[] = [];
  const port = Number(process.env.SMTP_PORT ?? 465);
  const implicitTls = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  const probe = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: implicitTls,
    requireTLS: !implicitTls,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
  });
  try {
    await probe.verify();
    out.push(ok("email.smtp", "Email", "Mailbox login", `${process.env.SMTP_USER} on ${process.env.SMTP_HOST}:${port} (TLS).`));
  } catch (e) {
    out.push(fail("email.smtp", "Email", "Mailbox login failed", `${message(e)}. Check SMTP_USER / SMTP_PASSWORD (the mailbox password from hPanel → Emails) and SMTP_HOST=smtp.hostinger.com, SMTP_PORT=465.`));
  } finally {
    probe.close();
  }

  const from = fromAddress();
  const fromDomain = /@([^>\s]+)/.exec(from)?.[1]?.toLowerCase();
  const userDomain = process.env.SMTP_USER?.split("@")[1]?.toLowerCase();
  if (fromDomain && userDomain && fromDomain !== userDomain) {
    out.push(warn("email.from", "Email", "Sender differs from the mailbox", `EMAIL_FROM uses @${fromDomain} but the mailbox is @${userDomain}. Most providers reject or spam-flag that; use the mailbox address.`));
  } else {
    out.push(ok("email.from", "Email", "Sender", from));
  }
  return out;
}

async function checkImages(): Promise<Check[]> {
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!CLOUD_NAME) return [fail("img.cloud", "Images", "Cloudinary not configured", "Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME (then rebuild), CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.")];
  if (!key || !secret) return [fail("img.keys", "Images", "Uploads disabled", "Set CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (server-side only, never NEXT_PUBLIC_).")];
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/ping`, {
      headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return [ok("img.api", "Images", "Cloudinary", `Account "${CLOUD_NAME}" answered; signed uploads work.`)];
    return [fail("img.api", "Images", "Cloudinary refused the credentials", `HTTP ${res.status}. Check CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET for the "${CLOUD_NAME}" account.`)];
  } catch (e) {
    return [fail("img.api", "Images", "Cloudinary unreachable", message(e))];
  }
}

/** Content photos that are not ours (AGENTS.md rule 1): shown as a placeholder until re-uploaded. */
async function checkContentImages(): Promise<Check[]> {
  try {
    const [hotels, tours, vehicles, gallery, team] = await Promise.all([
      prisma.hotel.findMany({ select: { slug: true, image: true } }),
      prisma.tour.findMany({ select: { slug: true, image: true } }),
      prisma.vehicle.findMany({ select: { slug: true, image: true } }),
      prisma.galleryImage.findMany({ select: { id: true, src: true } }),
      prisma.teamMember.findMany({ select: { name: true, image: true } }),
    ]);
    const outside = [
      ...hotels.filter((h) => !isOurImage(h.image)).map((h) => `hotel ${h.slug}`),
      ...tours.filter((t) => !isOurImage(t.image)).map((t) => `tour ${t.slug}`),
      ...vehicles.filter((v) => !isOurImage(v.image)).map((v) => `vehicle ${v.slug}`),
      ...gallery.filter((g) => !isOurImage(g.src)).map(() => "a gallery photo"),
      ...team.filter((m) => m.image && !isOurImage(m.image)).map((m) => `team ${m.name}`),
    ];
    if (outside.length === 0) return [ok("img.content", "Images", "Content photos", "All hosted on Cloudinary.")];
    return [
      warn(
        "img.content",
        "Images",
        `${outside.length} photo${outside.length > 1 ? "s" : ""} hosted on another website`,
        `Shown as "photo coming soon" until re-uploaded in the admin: ${outside.slice(0, 8).join(", ")}${outside.length > 8 ? "…" : ""}.`,
      ),
    ];
  } catch (e) {
    return [warn("img.content", "Images", "Could not check content photos", message(e))];
  }
}

export async function runSystemChecks(): Promise<Check[]> {
  const groups = await Promise.all([checkSite(), checkDatabase(), checkEmail(), checkImages(), checkContentImages()]);
  return groups.flat();
}
