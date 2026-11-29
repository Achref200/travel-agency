/**
 * End-to-end: the whole partner lifecycle through the real UI, in Chrome.
 *
 *   node --env-file=.env tests/e2e/full-flow.mjs [baseUrl] [screenshotDir]
 *
 * Requires the app running (npm run dev) on a LOCAL database. Emails are not
 * sent (no provider): links are read from the email log, exactly as staff
 * would read them in Admin → Sent emails.
 *
 * Flow: public site → apply → confirm email → admin approves → admin records
 * a €5,000 deposit → partner activates account → partner books a hotel →
 * admin confirms → voucher QR verified and used once → reuse and forgery
 * refused → admin invites staff → staff activate → staff blocked from
 * admin-only screens.
 */
import { createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? join(process.cwd(), "tests", "e2e", "screenshots");
mkdirSync(SHOTS, { recursive: true });

const db = new PrismaClient();
const host = new URL(process.env.DATABASE_URL ?? "mysql://x").hostname;
if (!["127.0.0.1", "localhost"].includes(host)) throw new Error("E2E creates data: run it against a local database only.");

const stamp = Date.now().toString(36);
const applicant = { name: "Sami Trabelsi", company: `E2E Voyages ${stamp}`, email: `e2e.${stamp}@gmail.com` };
const staffEmail = `staff.${stamp}@gmail.com`;
const PASSWORD = "Istanbul partner 2027";
const STAFF_PASSWORD = "Desk shift 2027 ok";

let step = 0;
const results = [];
async function check(name, fn) {
  step += 1;
  const label = `${String(step).padStart(2, "0")} ${name}`;
  try {
    await fn();
    results.push(`PASS ${label}`);
    console.log(`PASS ${label}`);
  } catch (error) {
    results.push(`FAIL ${label}: ${error.message.split("\n")[0]}`);
    console.log(`FAIL ${label}\n     ${error.message.split("\n").slice(0, 3).join("\n     ")}`);
    // Evidence: what every open page showed at the moment of failure.
    for (const [who, page] of Object.entries(pages)) {
      await page.screenshot({ path: join(SHOTS, `FAIL-${String(step).padStart(2, "0")}-${who}.png`), fullPage: true }).catch(() => {});
    }
    throw error;
  }
}
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(SHOTS, `${String(step).padStart(2, "0")}-${name}.png`), fullPage });
const latestLink = async (to, template, pattern) => {
  const mail = await db.emailLog.findFirst({ where: { to, template }, orderBy: { createdAt: "desc" } });
  if (!mail?.previewHtml) throw new Error(`no ${template} email for ${to}`);
  const href = new RegExp(`href="([^"]*${pattern}[^"]*)"`).exec(mail.previewHtml)?.[1];
  if (!href) throw new Error(`no ${pattern} link in ${template}`);
  return href.replace(/&amp;/g, "&").replace(/^https?:\/\/[^/]+/, BASE);
};
const expectText = async (page, text, timeout = 15_000) => page.getByText(text, { exact: false }).first().waitFor({ timeout });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = () => browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-GB" });
const visitor = await (await ctx()).newPage();
const admin = await (await ctx()).newPage();
const partner = await (await ctx()).newPage();
const staff = await (await ctx()).newPage();
const pages = { visitor, admin, partner, staff };
const errors = [];
for (const [who, p] of Object.entries({ visitor, admin, partner, staff })) {
  p.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
}

try {
  // ── Public site ──────────────────────────────────────────────────────────
  await check("home page shows the B2B pitch, no prices", async () => {
    await visitor.goto(`${BASE}/en`, { waitUntil: "networkidle" });
    await expectText(visitor, "Your travellers land in Istanbul. We take it from there.");
    await expectText(visitor, "How the partnership works");
    await expectText(visitor, "How about a beautiful tour?");
    const html = await visitor.content();
    if (/€\s?\d/.test(await visitor.locator("main").innerText())) throw new Error("a price is visible on the home page");
    if (html.includes("picsum.photos")) throw new Error("stock photo on the home page");
    await shot(visitor, "home", true);
  });

  await check("old booking URL redirects to the partner page", async () => {
    await visitor.goto(`${BASE}/en/booking`, { waitUntil: "domcontentloaded" });
    if (!visitor.url().endsWith("/en/partners")) throw new Error(`landed on ${visitor.url()}`);
  });

  await check("hotel page shows the partner box instead of a price", async () => {
    await visitor.goto(`${BASE}/en/hotels/grand-ons-hotel`, { waitUntil: "networkidle" });
    await expectText(visitor, "Available to partner agencies");
    await shot(visitor, "hotel-public");
  });

  // ── Application ─────────────────────────────────────────────────────────
  await check("agency applies", async () => {
    await visitor.goto(`${BASE}/en/partners`, { waitUntil: "networkidle" });
    await visitor.fill('input[name="fullName"]', applicant.name);
    await visitor.fill('input[name="companyName"]', applicant.company);
    await visitor.fill('input[name="email"]', applicant.email);
    await visitor.fill('input[name="phone"]', "+216 20 123 456");
    await visitor.fill('input[name="country"]', "Tunisia");
    await visitor.fill('input[name="city"]', "Sousse");
    await visitor.check('input[name="acceptTerms"]');
    await shot(visitor, "apply-filled", true);
    await visitor.getByRole("button", { name: "Send application" }).click();
    await expectText(visitor, "Application sent");
    await expectText(visitor, applicant.email);
    await shot(visitor, "apply-sent");
  });

  await check("applicant confirms the email with a button press", async () => {
    await visitor.goto(await latestLink(applicant.email, "application.verify", "/partners/verify"), { waitUntil: "networkidle" });
    await expectText(visitor, "Confirm your email");
    await visitor.getByRole("button", { name: "Confirm my email" }).click();
    await expectText(visitor, "Email confirmed");
    await shot(visitor, "email-confirmed");
  });

  // ── Admin approves and funds ────────────────────────────────────────────
  await check("admin signs in", async () => {
    await admin.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
    await admin.fill('input[type="email"]', process.env.ADMIN_EMAIL);
    await admin.fill('input[type="password"]', process.env.ADMIN_PASSWORD);
    await admin.getByRole("button", { name: /sign in/i }).click();
    await admin.waitForURL(`${BASE}/admin`, { timeout: 20_000 });
    await shot(admin, "admin-dashboard", true);
  });

  let partnerUrl = "";
  await check("admin approves the application", async () => {
    const app = await db.partnerApplication.findFirstOrThrow({ where: { email: applicant.email } });
    if (app.status !== "PENDING_REVIEW") throw new Error(`status ${app.status}`);
    await admin.goto(`${BASE}/admin/partners/applications/${app.id}`, { waitUntil: "networkidle" });
    await admin.getByRole("button", { name: "Approve partner" }).click();
    await shot(admin, "approve-dialog");
    await admin.getByRole("button", { name: "Approve and send invitation" }).click();
    await admin.waitForURL(/\/admin\/partners\/[^/]+\?approved=1/, { timeout: 20_000 });
    partnerUrl = admin.url().split("?")[0];
  });

  await check("admin records a €5,000 deposit", async () => {
    await admin.fill('input[name="amount"]', "5000");
    await admin.fill('input[name="description"]', "Bank transfer received");
    await admin.fill('input[name="externalRef"]', `TRF-${stamp}`);
    await admin.getByRole("button", { name: "Record movement" }).click();
    await expectText(admin, "€5,000.00 recorded");
    await admin.goto(partnerUrl, { waitUntil: "networkidle" });
    await expectText(admin, "€5,000.00");
    await shot(admin, "partner-funded", true);
  });

  // ── Partner activates and books ─────────────────────────────────────────
  await check("partner sets a password from the invitation and lands in the partner space", async () => {
    await partner.goto(await latestLink(applicant.email, "partner.welcome", "/partner/set-password"), { waitUntil: "networkidle" });
    await expectText(partner, "Activate your partner account");
    await partner.fill('input[name="password"]', PASSWORD);
    await partner.fill('input[name="confirm"]', PASSWORD);
    await partner.getByRole("button", { name: "Activate and sign in" }).click();
    await partner.waitForURL(/\/partner\?welcome=1/, { timeout: 20_000 });
    await expectText(partner, "Available to book");
    await shot(partner, "partner-overview", true);
  });

  let reference = "";
  await check("partner books a hotel with the calendar and sees the live price", async () => {
    await partner.goto(`${BASE}/partner/catalog/hotels/grand-ons-hotel`, { waitUntil: "networkidle" });
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d;
    };
    // Click check-in and check-out in the calendar (each day cell carries data-day="YYYY-MM-DD").
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const pick = async (d) => partner.locator(`[data-day="${iso(d)}"] button`).first().click();
    await pick(day(6));
    await pick(day(9));
    await partner.fill('input[name="leadGuestName"]', "Ayşe Öztürk");
    await expectText(partner, "3 nights ×", 20_000);
    await shot(partner, "booking-form", true);
    await partner.getByRole("button", { name: "Request reservation" }).click();
    await partner.waitForURL(/\/partner\/bookings\/MB-[A-Z0-9]{6}\?requested=1/, { timeout: 20_000 });
    reference = /MB-[A-Z0-9]{6}/.exec(partner.url())[0];
    await expectText(partner, "Awaiting decision");
    await shot(partner, "booking-requested", true);
  });

  // ── Admin confirms; voucher is verified and used once ───────────────────
  await check("admin confirms the reservation", async () => {
    await admin.goto(`${BASE}/admin/reservations/${reference}`, { waitUntil: "networkidle" });
    await admin.getByRole("button", { name: "Confirm reservation" }).click();
    await admin.getByRole("button", { name: "Confirm and send voucher" }).click();
    await expectText(admin, "Voucher MV-");
    await admin.reload({ waitUntil: "networkidle" });
    await expectText(admin, "Confirmed");
    await shot(admin, "reservation-confirmed", true);
  });

  await check("partner sees the confirmation and can download the voucher PDF", async () => {
    await partner.goto(`${BASE}/partner/bookings/${reference}`, { waitUntil: "networkidle" });
    await expectText(partner, "Confirmed");
    const res = await partner.request.get(`${BASE}/partner/bookings/${reference}/voucher`);
    if (res.status() !== 200 || !(res.headers()["content-type"] ?? "").includes("pdf")) throw new Error(`voucher download ${res.status()}`);
    await shot(partner, "booking-confirmed", true);
  });

  const booking = await db.partnerBooking.findUniqueOrThrow({ where: { reference }, include: { voucher: true } });
  const voucher = booking.voucher;
  const signature = createHmac("sha256", process.env.VOUCHER_SECRET).update(`voucher:${voucher.id}:${voucher.nonce}`).digest("base64url").slice(0, 32);

  await check("scanning the QR as staff shows a valid voucher", async () => {
    await admin.goto(`${BASE}/v/${voucher.code}?s=${signature}`, { waitUntil: "networkidle" });
    // The verdict arrives as an iOS-style card (success: green check), then stays on the page.
    const card = admin.getByRole("alertdialog");
    await card.getByText("Valid voucher").waitFor();
    await shot(admin, "voucher-valid-card");
    await card.getByRole("button", { name: "OK" }).click();
    await card.waitFor({ state: "detached" });
    await expectText(admin, "Valid voucher");
    await shot(admin, "voucher-valid", true);
  });

  await check("voucher is marked as used once", async () => {
    await admin.getByRole("button", { name: "Mark as used" }).click();
    // Success card, not a replay of the refreshed "Already used" verdict.
    const card = admin.getByRole("alertdialog");
    await card.getByText("Voucher accepted").waitFor();
    if (await card.getByText("Do not accept").count()) throw new Error("a failure card replaced the success card");
    await shot(admin, "voucher-accepted-card");
    await admin.reload({ waitUntil: "networkidle" });
    // A second scan: the failure card with the reason.
    const again = admin.getByRole("alertdialog");
    await again.getByText("Already used").waitFor();
    await shot(admin, "voucher-already-used-card");
    await shot(admin, "voucher-used");
  });

  await check("a forged QR for the same code is refused", async () => {
    await admin.goto(`${BASE}/v/${voucher.code}?s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, { waitUntil: "networkidle" });
    await admin.getByRole("alertdialog").getByText("Forged or altered QR code").waitFor();
    await shot(admin, "voucher-forged");
  });

  await check("statement shows deposit and charge on both sides", async () => {
    await partner.goto(`${BASE}/partner/statement`, { waitUntil: "networkidle" });
    // Scope to the table: the type filter also lists these words as <option>s.
    const table = partner.locator("table");
    await table.getByText("Reservation charge").waitFor();
    await table.getByText("Deposit").waitFor();
    if (!(await table.innerText()).includes("4,880.00")) throw new Error("running balance is not €4,880.00");
    await shot(partner, "statement", true);
  });

  // ── Staff ───────────────────────────────────────────────────────────────
  await check("admin invites a staff member", async () => {
    await admin.goto(`${BASE}/admin/team`, { waitUntil: "networkidle" });
    await admin.fill('input[name="name"]', "Elif Demir");
    await admin.fill('input[name="email"]', staffEmail);
    await admin.getByRole("button", { name: "Send invitation" }).click();
    await expectText(admin, "Invitation sent");
    await shot(admin, "team");
  });

  await check("staff activate their account and are kept out of admin-only screens", async () => {
    await staff.goto(await latestLink(staffEmail, "team.invite", "/admin/set-password"), { waitUntil: "networkidle" });
    await staff.fill('input[name="password"]', STAFF_PASSWORD);
    await staff.fill('input[name="confirm"]', STAFF_PASSWORD);
    await staff.getByRole("button", { name: /Save and open the back office/ }).click();
    await staff.waitForURL(`${BASE}/admin`, { timeout: 20_000 });
    if (await staff.getByRole("link", { name: "Booking rules" }).count()) throw new Error("staff see the Booking rules entry");
    await staff.goto(`${BASE}/admin/settings`, { waitUntil: "networkidle" });
    await expectText(staff, "reserved for administrators");
    await shot(staff, "staff-denied");
  });

  if (errors.length) throw new Error(`browser errors:\n${errors.join("\n")}`);
} finally {
  console.log(`\n${results.filter((r) => r.startsWith("PASS")).length}/${results.length} steps passed. Screenshots: ${SHOTS}`);
  if (errors.length) console.log(`Browser errors:\n${errors.join("\n")}`);
  await browser.close();
  await db.$disconnect();
}
