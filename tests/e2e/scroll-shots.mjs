/**
 * Scroll a public page step by step and screenshot the viewport at each stop,
 * so scroll-driven effects are captured as a visitor sees them (a full-page
 * capture would freeze them). Also reports horizontal overflow and page errors.
 *
 *   node tests/e2e/scroll-shots.mjs <outDir> <path> [width=1440] [stops=10] [base=http://localhost:3000]
 */
import { chromium } from "playwright-core";

const [OUT, PATH = "/en", W = "1440", STOPS = "10", BASE = "http://localhost:3000"] = process.argv.slice(2);
const width = Number(W);
const height = width < 700 ? 844 : 900;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE + PATH, { waitUntil: "networkidle" });
await page.waitForTimeout(1600);
const total = await page.evaluate(() => document.documentElement.scrollHeight);
const stops = Math.min(Number(STOPS), Math.ceil(total / height));
const name = PATH.replace(/\W+/g, "_") || "root";
for (let i = 0; i < stops; i++) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round((i * height) / 1.15));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}-${width}-${String(i).padStart(2, "0")}.png` });
}
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log(`${PATH} @${width}: height ${total}px, ${stops} shots, horizontal overflow ${overflow}px`);
if (errors.length) console.log("page errors:\n" + errors.join("\n"));
await browser.close();
