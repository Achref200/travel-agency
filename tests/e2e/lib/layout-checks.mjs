/**
 * In-page layout checks shared by the public-site audit (layout-audit.mjs)
 * and the signed-in panels audit (app-audit.mjs), so the two never drift.
 *
 * Reports, for the page as currently rendered:
 *   page-overflow    the page is wider than the screen
 *   wrapped-control  a short button / link / tab label wrapped to 2+ lines
 *   spill            text spills out of its own box
 *   pushed-out       a child sticks out of its flex/grid row
 * and on phones (width < 768):
 *   ios-zoom         a form field with text under 16px (iPhone zooms in on focus)
 *   small-target     an icon-only control smaller than 40×40px
 */
export async function checkLayout(page) {
  const mobile = page.viewportSize().width < 768;
  return page.evaluate((mobile) => {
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
    // beside a label is not a second line, nor is an overlaid count badge),
    // and rects closer than half a line are the same line.
    const textLines = (el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const rects = [];
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim()) continue;
        // Badges (counts) overlay the label: absolutely placed, not a line.
        if (t.parentElement && getComputedStyle(t.parentElement).position === "absolute") continue;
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
      if (!el.firstElementChild && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && s.display !== "inline") {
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
      // Sibling chain, not el.children: a <form> with a field named "children" shadows it.
      for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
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
    if (mobile) {
      // iPhone Safari zooms the page into any field whose text is under 16px.
      for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")) {
        if (!visible(el)) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < 16) out.push({ kind: "ios-zoom", detail: `<${el.tagName.toLowerCase()} name="${el.getAttribute("name") ?? ""}"> text is ${size}px — iPhone zooms in on focus (${where(el)})` });
      }
      // Icon-only controls need a thumb-sized target.
      for (const el of document.querySelectorAll("button, a[href], [role=button], summary")) {
        if (!visible(el) || label(el).replace(/[^\p{L}\p{N}]/gu, "").length > 0) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 40) out.push({ kind: "small-target", detail: `icon control "${el.getAttribute("aria-label") ?? el.tagName.toLowerCase()}" is ${Math.round(r.width)}×${Math.round(r.height)}px (${where(el)})` });
      }
    }
    return out.slice(0, 25);
  }, mobile);
}

/** Check at the top, then scrolled (the public navbar collapses on scroll). */
export async function auditPage(page) {
  const top = await checkLayout(page);
  await page.evaluate(() => window.scrollTo(0, Math.min(700, document.documentElement.scrollHeight)));
  await page.waitForTimeout(700);
  const scrolled = (await checkLayout(page)).map((i) => ({ ...i, detail: `${i.detail} [scrolled]` }));
  return [...top, ...scrolled];
}

/** Print findings grouped by kind+detail; returns true when clean. */
export function report(findings, base, scopeLine) {
  if (findings.length === 0) {
    console.log(`Layout audit: clean — ${scopeLine}.`);
    return true;
  }
  const grouped = new Map();
  for (const f of findings) {
    const key = `${f.kind}: ${f.detail.replace(/\d+×\d+px/g, "N×Npx").replace(/\d+(\.\d+)?px/g, "Npx")}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(`${f.url.replace(base, "")}@${f.width}`);
  }
  console.log(`Layout audit: ${findings.length} findings, ${grouped.size} distinct\n`);
  for (const [key, where] of grouped) console.log(`${key}\n    ${where.slice(0, 6).join("  ")}${where.length > 6 ? `  … +${where.length - 6}` : ""}`);
  return false;
}
