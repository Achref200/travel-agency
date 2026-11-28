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
 * collapses into a narrower pill once the page scrolls).
 *
 *   node tests/e2e/layout-audit.mjs [base=http://localhost:3000] [pages=/,/hotels,…]
 * Exit code 1 when anything is found.
 */
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const PAGES = (process.argv[3] ?? "/,/hotels,/tours,/vehicles,/about,/partners,/contact,/faq,/meeting-points,/hotels/grand-ons-hotel").split(",");
const LOCALES = ["en", "fr", "tr", "ar"];
const WIDTHS = [360, 768, 1024, 1280, 1440];

const browser = await chromium.launch({ channel: "chrome", headless: true });
const findings = [];

for (const width of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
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
      const audit = () => page.evaluate(() => {
        const out = [];
        const doc = document.documentElement;
        if (doc.scrollWidth > window.innerWidth + 1) out.push({ kind: "page-overflow", detail: `${doc.scrollWidth - window.innerWidth}px wider than the viewport` });

        const visible = (el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false;
          // Hidden menus are often only transparent: walk up for opacity 0.
          for (let n = el; n && n !== document.body; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
          }
          return true;
        };
        // Number of text lines in an element: only text nodes count (an icon
        // beside a label is not a second line), and rects closer than half a
        // line are the same line.
        const textLines = (el) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const rects = [];
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            if (!t.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(t);
            rects.push(...[...range.getClientRects()].filter((r) => r.width > 1));
          }
          rects.sort((a, b) => a.top - b.top);
          let lines = 0;
          let last = -Infinity;
          for (const r of rects) {
            if (r.top - last > r.height * 0.5) lines++;
            last = r.top;
          }
          return lines;
        };
        const label = (el) => (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
        const where = (el) => {
          const landmark = el.closest("header,nav,footer,main section,aside,form,[role=dialog]");
          return landmark ? landmark.tagName.toLowerCase() + (landmark.id ? `#${landmark.id}` : "") : "body";
        };

        // Single-line controls that wrapped: count line boxes of the label text.
        const controls = document.querySelectorAll("header a, header button, nav a, button, a[class*='rounded-full'], a[class*='h-1'], [role=tab]");
        for (const el of controls) {
          if (!visible(el)) continue;
          const text = label(el);
          // Short labels must stay on one line; sentences (FAQ questions, cards) may wrap.
          if (!text || text.length < 3 || text.length > 32 || el.hasAttribute("aria-expanded") && el.closest("section")) continue;
          const isBlockLink = el.tagName === "A" && el.querySelector("img,h2,h3,p");
          const lines = textLines(el);
          if (lines > 1 && !isBlockLink) out.push({ kind: "wrapped-control", detail: `"${text}" wraps to ${lines} lines (${where(el)})` });
        }

        // Content spilling out of a box that does not scroll on purpose.
        for (const el of document.querySelectorAll("body *")) {
          if (!visible(el) || el.closest(".rail-track,.marquee,[data-scroll],svg,table")) continue;
          const s = getComputedStyle(el);
          if (/(auto|scroll|hidden|clip)/.test(s.overflowX) || s.whiteSpace === "nowrap" && s.textOverflow === "ellipsis") continue;
          if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && s.display !== "inline") {
            out.push({ kind: "spill", detail: `<${el.tagName.toLowerCase()}> "${label(el)}" spills ${el.scrollWidth - el.clientWidth}px (${where(el)})` });
          }
        }
        // Children pushed out of their row: a flex/grid container that does
        // not scroll, with a child past its edge. Absolutely positioned
        // children and intentional negative margins (edge-to-edge rails) are
        // placed on purpose and skipped.
        for (const el of document.querySelectorAll("body *")) {
          if (!visible(el) || el.closest(".rail-track,.marquee,[data-scroll],svg,table")) continue;
          const s = getComputedStyle(el);
          if (!/flex|grid/.test(s.display) || /(auto|scroll|hidden|clip)/.test(s.overflowX)) continue;
          const box = el.getBoundingClientRect();
          for (const child of el.children) {
            if (!visible(child)) continue;
            const cs = getComputedStyle(child);
            if (/absolute|fixed/.test(cs.position) || parseFloat(cs.marginLeft) < 0 || parseFloat(cs.marginRight) < 0) continue;
            // Rotated/scaled on purpose (e.g. a plus turned into a close cross): its box grows, the glyph does not.
            if (cs.rotate !== "none" || cs.scale !== "none" || cs.transform !== "none") continue;
            const r = child.getBoundingClientRect();
            const past = Math.max(r.right - box.right, box.left - r.left);
            if (past > 2) out.push({ kind: "pushed-out", detail: `"${label(child) || child.tagName.toLowerCase()}" sticks out of its row by ${Math.round(past)}px (${where(el)})` });
          }
        }
        return out.slice(0, 15);
      });
      for (const i of await audit()) findings.push({ url, width, ...i });
      // Scrolled state: the navbar collapses into the floating pill.
      await page.evaluate(() => window.scrollTo(0, Math.min(700, document.documentElement.scrollHeight)));
      await page.waitForTimeout(700);
      for (const i of await audit()) findings.push({ url, width, ...i, detail: `${i.detail} [scrolled]` });
    }
  }
  await context.close();
}
await browser.close();

if (findings.length === 0) {
  console.log(`Layout audit: clean — ${PAGES.length} pages × ${LOCALES.length} locales × ${WIDTHS.length} widths.`);
} else {
  const grouped = new Map();
  for (const f of findings) {
    const key = `${f.kind}: ${f.detail.replace(/\d+px/g, "Npx")}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(`${f.url.replace(BASE, "")}@${f.width}`);
  }
  console.log(`Layout audit: ${findings.length} findings, ${grouped.size} distinct\n`);
  for (const [key, where] of grouped) console.log(`${key}\n    ${where.slice(0, 6).join("  ")}${where.length > 6 ? `  … +${where.length - 6}` : ""}`);
  process.exitCode = 1;
}
