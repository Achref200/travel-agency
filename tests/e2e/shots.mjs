/**
 * Screenshot any pages as a signed-in admin or the demo partner.
 *
 *   node --env-file=.env tests/e2e/shots.mjs <outDir> admin:/admin partner:/partner public:/en@390 …
 *
 * `@390` renders at phone width. Local development only (uses .env admin and
 * the demo partner from `npm run db:demo`).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const [, , outDir, ...targets] = process.argv;
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const sessions = {};
const errors = [];

async function session(kind, width) {
  const key = `${kind}@${width}`;
  if (sessions[key]) return sessions[key];
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1 });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${key}: ${e.message}`));
  if (kind === "admin") {
    const res = await page.request.post(`${BASE}/api/admin/login`, { data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    if (!res.ok()) throw new Error(`admin login ${res.status()}`);
  } else if (kind === "partner") {
    await page.goto(`${BASE}/partner/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "achref@demo.marwen.local");
    await page.fill('input[name="password"]', "Partner demo 2027");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/partner(\?|$)/, { timeout: 20_000 });
  }
  sessions[key] = page;
  return page;
}

for (const target of targets) {
  const [kind, rest] = target.split(/:(.*)/s);
  const [path, w] = rest.split("@");
  const width = Number(w) || 1440;
  const page = await session(kind, width);
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const file = join(outDir, `${kind}${path.replace(/[^a-z0-9]+/gi, "_")}${width < 600 ? "_phone" : ""}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(`${file}${overflow > 1 ? `  ⚠ ${overflow}px horizontal overflow` : ""}`);
}
if (errors.length) console.log(`PAGE ERRORS:\n${errors.join("\n")}`);
await browser.close();
