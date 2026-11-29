/**
 * Transfer booking in a real browser, as the demo partner:
 * route → day → pick-up details → passengers → live price → request.
 *
 *   node --env-file=.env tests/e2e/transfer-flow.mjs [baseUrl] [outDir]
 */
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const step = (s) => console.log(`✓ ${s}`);

try {
  await page.goto(`${BASE}/partner/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(process.env.DEMO_PARTNER_EMAIL ?? "achref@demo.marwen.local");
  await page.getByLabel("Password", { exact: true }).fill(process.env.DEMO_PARTNER_PASSWORD ?? "Partner demo 2027");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/partner(\?|$)/, { timeout: 20_000 });
  step("signed in as the demo partner");

  await page.goto(`${BASE}/partner/catalog/transfers`, { waitUntil: "networkidle" });
  const request = page.getByRole("button", { name: "Request reservation" });
  if (!(await request.isDisabled())) throw new Error("Request is enabled before anything is chosen");
  step("request disabled on an empty form");

  const route = page.getByLabel("From and to");
  const firstRoute = await route.locator("option:not([disabled])").first().getAttribute("value");
  await route.selectOption(firstRoute);
  await page.locator("td[data-day]:not([data-disabled]):not([data-outside]) button").nth(4).click();
  await page.getByLabel("Pick-up time").fill("14:30");
  await page.getByLabel("Flight number").fill("tk1234");
  await page.getByLabel("Bags", { exact: true }).fill("2");
  await page.getByLabel("Lead guest full name").fill("Nadia Haddad");
  await page.getByText(/One way, per vehicle/).waitFor({ timeout: 10_000 });
  const oneWay = await page.locator("aside [aria-live] p").first().textContent();
  step(`one-way price shown: ${oneWay}`);

  await page.getByLabel("Add the return transfer").check();
  const returnDay = await page.getByLabel("Return day").getAttribute("min");
  const [y, m, d] = returnDay.split("-").map(Number);
  const later = new Date(Date.UTC(y, m - 1, d + 3)).toISOString().slice(0, 10);
  await page.getByLabel("Return day").fill(later);
  await page.getByLabel("Return pick-up time").fill("09:00");
  await page.getByText(/Return trip, 2 ×/).waitFor({ timeout: 10_000 });
  const back = await page.locator("aside [aria-live] p").first().textContent();
  step(`return price shown: ${back}`);
  if (OUT) await page.screenshot({ path: `${OUT}/transfer-form.png`, fullPage: true });

  await page.getByLabel("Adults", { exact: true }).fill("9");
  await page.getByText(/seats \d+\. Choose a larger vehicle/).waitFor({ timeout: 10_000 });
  if (!(await request.isDisabled())) throw new Error("Request enabled for an over-capacity vehicle");
  step("over-capacity vehicle refused, request disabled");
  await page.getByLabel("Adults", { exact: true }).fill("2");
  await page.getByText(/Return trip, 2 ×/).waitFor({ timeout: 10_000 });

  await request.click();
  await page.waitForURL(/\/partner\/bookings\/MB-[A-Z0-9]+\?requested=1/, { timeout: 20_000 });
  for (const text of ["14:30", "TK1234", "Return"]) await page.getByText(text, { exact: false }).first().waitFor();
  step(`requested ${page.url().match(/MB-[A-Z0-9]+/)[0]} with pick-up, flight and return on the reservation`);
  if (OUT) await page.screenshot({ path: `${OUT}/transfer-requested.png`, fullPage: true });

  if (errors.length) throw new Error(`Page errors:\n${errors.join("\n")}`);
  console.log("Transfer flow OK");
} catch (error) {
  if (OUT) await page.screenshot({ path: `${OUT}/transfer-failure.png`, fullPage: true });
  console.error("✗", error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
