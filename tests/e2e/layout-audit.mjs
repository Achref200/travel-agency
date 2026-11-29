/**
 * Layout audit across languages and breakpoints.
 *
 * Text length changes with the language ("Partner sign in" → "Espace
 * partenaire" → "دخول الشركاء"), so a layout that fits in English can wrap or
 * spill in French. This loads each page in every locale at every breakpoint
 * and reports, per page:
 *   - horizontal page overflow
 *   - controls (buttons, nav links, pills) whose label wrapped to 2+ lines
 *   - elements whose content spills out of their own box
 *   - children pushed out of their flex/grid row (e.g. a button sticking
 *     out of the navbar pill)
 * Each page is checked twice: at the top, and scrolled (the navbar
 * collapses into a narrower pill once the page scrolls). On phones it also
 * flags fields that make iPhone zoom in and icon buttons too small to tap.
 * The checks themselves live in lib/layout-checks.mjs.
 *
 *   node tests/e2e/layout-audit.mjs [base=http://localhost:3000] [pages=/,/hotels,…]
 * Exit code 1 when anything is found.
 */
import { chromium } from "playwright-core";
import { auditPage, report } from "./lib/layout-checks.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const PAGES = (process.argv[3] ?? "/,/hotels,/tours,/vehicles,/about,/partners,/contact,/faq,/meeting-points,/hotels/grand-ons-hotel").split(",");
const LOCALES = ["en", "fr", "tr", "ar"];
const WIDTHS = (process.argv[4] ?? "360,768,1024,1280,1440").split(",").map(Number);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const findings = [];

for (const width of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 800 : 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  for (const locale of LOCALES) {
    for (const path of PAGES) {
      const url = `${BASE}/${locale}${path === "/" ? "" : path}`;
      try {
        await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
      } catch {
        findings.push({ url, width, kind: "load", detail: "did not load" });
        continue;
      }
      for (const i of await auditPage(page)) findings.push({ url, width, ...i });
    }
  }
  await context.close();
}
await browser.close();

if (!report(findings, BASE, `${PAGES.length} pages × ${LOCALES.length} locales × ${WIDTHS.length} widths, top and scrolled`)) process.exitCode = 1;
