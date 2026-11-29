/**
 * The account on a phone, end to end, for both spaces: the avatar opens the
 * bottom sheet (not the desktop dropdown), Appearance is saved from it, the
 * back office "More" tab reaches the remaining sections, the bell opens the Notifications screen, and the "Email copies" switch there
 * is saved on the account (survives a reload). Restores the defaults.
 *
 *   node --env-file=.env tests/e2e/mobile-account.mjs [base] [outDir]
 */
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const step = (s) => console.log(`✓ ${s}`);

const savedPreference = (page) => page.waitForResponse((r) => r.url().includes("/api/me/preferences") && r.request().method() === "POST");

async function run(kind) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${kind}: ${e.message}`));
  if (kind === "admin") {
    await page.request.post(`${BASE}/api/admin/login`, { data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    await page.goto(`${BASE}/admin`, { waitUntil: "load" });
  } else {
    await page.goto(`${BASE}/partner/login`, { waitUntil: "load" });
    await page.fill('input[name="email"]', "achref@demo.marwen.local");
    await page.fill('input[name="password"]', "Partner demo 2027");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/partner(\?|$)/, { timeout: 20_000 });
  }

  // Start from the defaults whatever an earlier run left behind.
  const reset = await page.request.post(`${BASE}/api/me/preferences`, { data: { theme: "LIGHT", locale: "en", emailNotifications: true } });
  if (!reset.ok()) throw new Error(`${kind}: reset answered HTTP ${reset.status()}`);
  await page.reload({ waitUntil: "load" });

  // 1. The desktop dropdown is not reachable on a phone; the sheet is.
  if (await page.getByRole("button", { name: "Account menu" }).isVisible()) throw new Error(`${kind}: desktop account menu visible on a phone`);
  await page.getByRole("button", { name: "Account", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.waitFor();
  const box = await sheet.boundingBox();
  if (!box || Math.round(box.y + box.height) < 840 || box.width < 389) throw new Error(`${kind}: account sheet is not a full-width bottom sheet (${JSON.stringify(box)})`);
  if (await sheet.getByText("Email me my notifications").count()) throw new Error(`${kind}: email toggle still in the account sheet`);
  step(`${kind}: avatar opens the bottom sheet`);

  // 2. Appearance from the sheet is applied and saved.
  let saved = savedPreference(page);
  await sheet.getByRole("radio", { name: "Dark" }).click();
  if (!(await saved).ok()) throw new Error(`${kind}: Dark not saved`);
  if ((await page.evaluate(() => document.documentElement.dataset.panelTheme)) !== "dark") throw new Error(`${kind}: dark not applied`);
  if (OUT) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${kind}-account-sheet-dark.png` });
  }
  saved = savedPreference(page);
  await sheet.getByRole("radio", { name: "Light" }).click();
  if (!(await saved).ok()) throw new Error(`${kind}: Light not saved`);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  step(`${kind}: appearance saved from the sheet`);

  // 3. Sections the tabs do not reach live under "More" (back office); the
  //    partner tabs reach everything, so the partner bar has no More tab.
  const more = page.getByRole("button", { name: /^More sections/ });
  if (kind === "admin") {
    await more.click();
    const moreSheet = page.getByRole("dialog");
    await moreSheet.getByRole("link", { name: "Audit log" }).click();
    await page.waitForURL(/\/admin\/audit$/, { timeout: 20_000 });
    if ((await more.getAttribute("class"))?.includes("text-muted")) throw new Error("admin: More not highlighted inside one of its sections");
    if (await page.getByRole("button", { name: "Open menu" }).isVisible()) throw new Error("admin: drawer button still shown next to the tab bar");
    step("admin: More sheet reaches the other sections");
  } else if (await more.count()) {
    throw new Error("partner: unexpected More tab (the five tabs reach every section)");
  }

  // 4. The bell opens the Notifications screen, where the email switch lives.
  await page.getByRole("link", { name: /^Notifications/ }).click();
  await page.waitForURL(/\/notifications$/, { timeout: 20_000 });
  const mail = page.getByRole("switch", { name: "Email copies of notifications" });
  await mail.waitFor();
  if ((await mail.getAttribute("aria-checked")) !== "true") throw new Error(`${kind}: email copies should start on`);
  saved = savedPreference(page);
  await mail.click();
  if (!(await saved).ok()) throw new Error(`${kind}: email switch not saved`);
  await page.reload({ waitUntil: "load" });
  if ((await page.getByRole("switch", { name: "Email copies of notifications" }).getAttribute("aria-checked")) !== "false") {
    throw new Error(`${kind}: email copies off not kept after reload`);
  }
  if (OUT) await page.screenshot({ path: `${OUT}/${kind}-notification-settings.png` });
  step(`${kind}: email copies switch saved on the Notifications screen`);

  // Restore.
  const restore = await page.request.post(`${BASE}/api/me/preferences`, { data: { theme: "LIGHT", locale: "en", emailNotifications: true } });
  if (!restore.ok()) throw new Error(`${kind}: restore answered HTTP ${restore.status()}`);
  await context.close();
}

try {
  await run("admin");
  await run("partner");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("Mobile account check OK");
} catch (error) {
  console.error("✗", error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
