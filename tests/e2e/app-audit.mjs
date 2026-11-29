/**
 * Layout audit of the signed-in spaces (admin back office and partner
 * platform) plus their sign-in pages, from phone to desktop. Agencies often
 * work from a phone only, so every screen must fit like an app: no sideways
 * scroll, no labels wrapping or sticking out, no fields that make iPhone zoom,
 * no icon buttons too small for a thumb. Same checks as the public audit
 * (lib/layout-checks.mjs). Detail pages are discovered from the lists, and
 * the mobile menu is also checked open.
 *
 *   node --env-file=.env tests/e2e/app-audit.mjs [base=http://localhost:3000] [widths=360,390,768,1024,1440]
 * Signs in with ADMIN_EMAIL / ADMIN_PASSWORD and the demo partner.
 * Exit code 1 when anything is found.
 */
import { chromium } from "playwright-core";
import { checkLayout, report } from "./lib/layout-checks.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const WIDTHS = (process.argv[3] ?? "360,390,768,1024,1440").split(",").map(Number);
const PARTNER = { email: process.env.DEMO_PARTNER_EMAIL ?? "achref@demo.marwen.local", password: process.env.DEMO_PARTNER_PASSWORD ?? "Partner demo 2027" };

const ADMIN_PAGES = [
  "/admin",
  "/admin/reservations?status=ALL",
  "/admin/vouchers",
  "/admin/partners",
  "/admin/partners/applications",
  "/admin/team",
  "/admin/settings",
  "/admin/audit",
  "/admin/mailbox",
  "/admin/system",
  "/admin/messages",
  "/admin/bookings",
  "/admin/notifications",
  "/admin/hotels",
  "/admin/hotels/new",
];
const PARTNER_PAGES = [
  "/partner",
  "/partner/catalog/hotels",
  "/partner/catalog/experiences",
  "/partner/catalog/transfers",
  "/partner/bookings",
  "/partner/statement",
  "/partner/profile",
  "/partner/notifications",
];
const PUBLIC_AUTH_PAGES = ["/admin/login", "/partner/login", "/partner/forgot-password"];

const browser = await chromium.launch({ channel: "chrome", headless: true });
const findings = [];

/** First link on a list page matching a pattern, to audit a real detail page. */
async function firstLink(page, listPath, pattern) {
  await page.goto(BASE + listPath, { waitUntil: "load", timeout: 60_000 });
  const href = await page.evaluate((src) => [...document.querySelectorAll("main a[href]")].map((a) => a.getAttribute("href")).find((h) => new RegExp(src).test(h)), pattern.source);
  return href ?? null;
}

async function signIn(context, kind) {
  const page = await context.newPage();
  if (kind === "admin") {
    const res = await page.request.post(`${BASE}/api/admin/login`, { data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    if (!res.ok()) throw new Error(`admin login ${res.status()}`);
  } else {
    await page.goto(`${BASE}/partner/login`, { waitUntil: "load", timeout: 60_000 });
    await page.fill('input[name="email"]', PARTNER.email);
    await page.fill('input[name="password"]', PARTNER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/partner(\?|$)/, { timeout: 20_000 });
  }
  return page;
}

async function auditAt(page, path, width) {
  const url = BASE + path;
  try {
    await page.goto(url, { waitUntil: "load", timeout: 60_000 });
    await page.waitForTimeout(800);
  } catch {
    findings.push({ url, width, kind: "load", detail: "did not load" });
    return;
  }
  for (const i of await checkLayout(page)) findings.push({ url, width, ...i });
}

// Detail pages, discovered once at desktop width.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const admin = await signIn(context, "admin");
  for (const [list, re] of [
    ["/admin/reservations?status=ALL", /^\/admin\/reservations\/MB-/],
    ["/admin/partners", /^\/admin\/partners\/(?!applications)[a-z0-9]+$/],
    ["/admin/partners/applications?status=ALL", /^\/admin\/partners\/applications\/[a-z0-9]+$/],
    ["/admin/hotels", /^\/admin\/hotels\/[a-z0-9]+$/],
  ]) {
    const href = await firstLink(admin, list, re);
    if (href) ADMIN_PAGES.push(href);
  }
  await context.close();
  const context2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const partner = await signIn(context2, "partner");
  for (const [list, re] of [
    ["/partner/bookings", /^\/partner\/bookings\/MB-/],
    ["/partner/catalog/hotels", /^\/partner\/catalog\/hotels\/[^/?]+$/],
    ["/partner/catalog/experiences", /^\/partner\/catalog\/experiences\/[^/?]+$/],
  ]) {
    const href = await firstLink(partner, list, re);
    if (href) PARTNER_PAGES.push(href);
  }
  await context2.close();
}

for (const width of WIDTHS) {
  const viewport = { width, height: width < 768 ? 800 : 900 };
  // Sign-in pages (no session).
  const anon = await browser.newContext({ viewport, reducedMotion: "reduce" });
  const anonPage = await anon.newPage();
  for (const path of PUBLIC_AUTH_PAGES) await auditAt(anonPage, path, width);
  await anon.close();

  for (const [kind, pages] of [["admin", ADMIN_PAGES], ["partner", PARTNER_PAGES]]) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const page = await signIn(context, kind);
    for (const path of pages) await auditAt(page, path, width);
    // Phones: each sheet the app bar and tab bar open — the "More" sections
    // sheet (back office), the account sheet, and the drawer where a space
    // still has one.
    if (width < 768) {
      for (const [name, tag] of [["More sections", "more open"], ["Account", "account open"], ["Open menu", "menu open"]]) {
        await page.goto(BASE + pages[0], { waitUntil: "load", timeout: 60_000 });
        const toggle = page.getByRole("button", { name, exact: name !== "More sections" }).first();
        if (!(await toggle.isVisible())) continue;
        await toggle.click();
        await page.waitForTimeout(500);
        for (const i of await checkLayout(page)) findings.push({ url: BASE + pages[0], width, ...i, detail: `${i.detail} [${tag}]` });
      }
    }
    await context.close();
  }
}
await browser.close();

const total = ADMIN_PAGES.length + PARTNER_PAGES.length + PUBLIC_AUTH_PAGES.length;
if (!report(findings, BASE, `${total} screens × ${WIDTHS.length} widths`)) process.exitCode = 1;
