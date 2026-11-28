/**
 * Panel appearance, end to end: sign in, switch to Dark from the profile
 * menu, confirm it is saved (survives a reload), capture the panel and a
 * side sheet in dark, then restore "Same as device".
 *
 *   node --env-file=.env tests/e2e/theme-check.mjs [base] [outDir]
 */
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const step = (s) => console.log(`✓ ${s}`);

async function run(kind) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on("pageerror", (e) => errors.push(`${kind}: ${e.message}`));
  if (kind === "admin") {
    await page.request.post(`${BASE}/api/admin/login`, { data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    await page.goto(`${BASE}/admin/reservations?status=ALL`, { waitUntil: "networkidle" });
  } else {
    await page.goto(`${BASE}/partner/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "achref@demo.marwen.local");
    await page.fill('input[name="password"]', "Partner demo 2027");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/partner(\?|$)/, { timeout: 20_000 });
  }

  // Start from the defaults whatever an earlier run left behind.
  const reset = await page.request.post(`${BASE}/api/me/preferences`, { data: { theme: "SYSTEM", locale: "en" } });
  if (!reset.ok()) throw new Error(`${kind}: reset answered HTTP ${reset.status()}`);
  await page.reload({ waitUntil: "networkidle" });

  const pick = async (sub, choice) => {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: sub }).hover();
    const saved = page.waitForResponse((r) => r.url().includes("/api/me/preferences") && r.request().method() === "POST");
    await page.getByRole("menuitemradio", { name: choice }).click();
    const response = await saved;
    if (!response.ok()) throw new Error(`${kind}: ${sub} → ${choice} answered HTTP ${response.status()}`);
    await page.getByRole("menu").first().waitFor({ state: "detached" });
  };

  await pick("Appearance", "Dark");
  if ((await page.evaluate(() => document.documentElement.dataset.panelTheme)) !== "dark") throw new Error(`${kind}: theme not applied`);
  await page.reload({ waitUntil: "networkidle" });
  const kept = await page.evaluate(() => document.querySelector("[data-panel-theme]")?.getAttribute("data-panel-theme"));
  if (kept !== "dark") throw new Error(`${kind}: dark not kept after reload (${kept})`);
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector("body [data-panel-theme]")).backgroundColor);
  step(`${kind}: dark applied and saved (background ${bg})`);
  await page.waitForTimeout(400);
  if (OUT) await page.screenshot({ path: `${OUT}/${kind}-dark.png` });

  if (kind === "admin") {
    await page.getByRole("button", { name: /View|Review/ }).first().click();
    await page.waitForTimeout(500);
    if (OUT) await page.screenshot({ path: `${OUT}/${kind}-dark-sheet.png` });
    await page.keyboard.press("Escape");
  }

  await pick("Language", "Français");
  step(`${kind}: language choice saved`);
  await pick("Language", "English");
  await pick("Appearance", "Same as device");
  step(`${kind}: restored`);
}

try {
  await run("admin");
  await run("partner");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("Theme check OK");
} catch (error) {
  console.error("✗", error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
