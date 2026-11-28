/**
 * Visual review screenshots (desktop 1440 and phone 390) of the public pages
 * whose layout and motion matter most. Not assertions on pixels — evidence
 * for a human (or Claude) to look at before a release.
 *
 *   node --env-file=.env tests/e2e/visual-check.mjs [baseUrl] [outDir]
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? join(process.cwd(), "tests", "e2e", "screenshots");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const desktop = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
const problems = [];
for (const p of [desktop, phone]) p.on("pageerror", (e) => problems.push(e.message));

const settle = (p) => p.waitForTimeout(900);

// Partner page, first screen: the form must be visible without scrolling on desktop.
await desktop.goto(`${BASE}/en/partners`, { waitUntil: "networkidle" });
await settle(desktop);
await desktop.screenshot({ path: join(OUT, "v-partners-desktop.png") });
const submit = desktop.getByRole("button", { name: "Send application" });
console.log("submit disabled while empty:", await submit.isDisabled());
const box = await desktop.locator("#apply").boundingBox();
console.log("form top on desktop (px):", Math.round(box?.y ?? -1));

// Fill and submit: success panel.
const stamp = Date.now().toString(36);
await desktop.fill('input[name="fullName"]', "Leila Mansour");
await desktop.fill('input[name="companyName"]', `Visual Check ${stamp}`);
await desktop.fill('input[name="email"]', `visual.${stamp}@gmail.com`);
await desktop.fill('input[name="phone"]', "+216 22 333 444");
await desktop.fill('input[name="country"]', "Tunisia");
await desktop.fill('input[name="city"]', "Tunis");
console.log("submit disabled before terms:", await submit.isDisabled());
await desktop.check('input[name="acceptTerms"]');
console.log("submit enabled when complete:", await submit.isEnabled());
await submit.click();
await desktop.getByText("Application sent").waitFor({ timeout: 20_000 });
await desktop.locator("#apply").screenshot({ path: join(OUT, "v-partners-success.png") });

// Phone: partner page full height, then Arabic (RTL).
await phone.goto(`${BASE}/en/partners`, { waitUntil: "networkidle" });
await settle(phone);
await phone.screenshot({ path: join(OUT, "v-partners-phone.png"), fullPage: true });
await phone.goto(`${BASE}/ar/partners`, { waitUntil: "networkidle" });
await settle(phone);
await phone.screenshot({ path: join(OUT, "v-partners-phone-ar.png") });

// Home: hero after its load sequence, then mid-way through the scroll statement.
await desktop.goto(`${BASE}/en`, { waitUntil: "networkidle" });
await desktop.waitForTimeout(2500); // let the typewriter type
await desktop.screenshot({ path: join(OUT, "v-home-hero.png") });
const statement = desktop.locator(".scroll-statement");
const top = await statement.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
await desktop.evaluate((y) => window.scrollTo(0, y - 380), top);
await settle(desktop);
await desktop.screenshot({ path: join(OUT, "v-home-statement-mid.png") });
const lit = await desktop.$$eval(".scroll-words > span", (spans) => spans.map((s) => Number(getComputedStyle(s).opacity)));
console.log("statement word opacities (first, middle, last):", lit[0], lit[Math.floor(lit.length / 2)], lit.at(-1));
await phone.goto(`${BASE}/en`, { waitUntil: "networkidle" });
await settle(phone);
await phone.screenshot({ path: join(OUT, "v-home-phone.png") });

// Horizontal overflow is the most common mobile breakage.
for (const path of ["/en", "/en/partners", "/ar/partners", "/en/hotels", "/en/hotels/grand-ons-hotel", "/en/tours"]) {
  await phone.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) problems.push(`${path}: page is ${overflow}px wider than the phone screen`);
}

console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "no page errors, no horizontal overflow on phone");
await browser.close();
