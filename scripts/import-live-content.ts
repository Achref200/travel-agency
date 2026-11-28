/**
 * Copy the PUBLIC content of the live site into the LOCAL database, so local
 * work starts from what Marwen actually publishes:
 *
 *   npm run db:import-live            # dry run: fetch, parse, print counts
 *   npm run db:import-live -- --yes   # replace local content tables
 *
 * Read-only towards production: it only issues GET requests to public pages
 * and the public hotel API. It never touches production data, and it only
 * copies what any visitor can see — no bookings, messages or accounts.
 *
 * Writes only to a local database, unless ALLOW_IMPORT=preprod is set to fill
 * the pre-prod database (see DEPLOY.md). It never writes to production.
 *
 * Sources, most exact first:
 *  - hotels:  /api/hotels/<slug> (full records, all four languages)
 *  - FAQ, routes: the React payload of the home page (complete objects)
 *  - tours, testimonials, gallery, vehicles, team, milestones: rendered HTML,
 *    once per language, merged into localized records.
 */
import { parse, type HTMLElement } from "node-html-parser";
import { Prisma, PrismaClient } from "@prisma/client";

const SITE = "https://marwentravel.com";
const LOCALES = ["en", "fr", "tr", "ar"] as const;
type Locale = (typeof LOCALES)[number];
type Localized = Record<Locale, string>;

const apply = process.argv.includes("--yes");

// ── Fetching ───────────────────────────────────────────────────────────────

async function get(path: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${SITE}${path}`, {
      headers: { "User-Agent": "MarwenTravel-ContentSync/1.0", Accept: "text/html,application/json" },
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) return res.text();
    // The CDN occasionally answers 403/5xx under its bot check; back off and retry.
    if (attempt >= 4) throw new Error(`GET ${path} → HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

const pages = new Map<string, Promise<HTMLElement>>();
function page(path: string): Promise<HTMLElement> {
  if (!pages.has(path)) pages.set(path, get(path).then((html) => parse(html)));
  return pages.get(path)!;
}

const text = (el: HTMLElement | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const decode = (s: string) => parse(`<p>${s}</p>`).textContent;

function localized(values: Partial<Record<Locale, string>>): Localized {
  const en = values.en ?? "";
  return { en, fr: values.fr || en, tr: values.tr || en, ar: values.ar || en };
}

/** next/image routes non-Cloudinary sources through a Cloudinary fetch URL; recover the original. */
function originalImage(src: string): string {
  const fetchMatch = /\/image\/fetch\/[^/]+\/(.+)$/.exec(src);
  return fetchMatch ? decodeURIComponent(fetchMatch[1]) : src.replace(/&amp;/g, "&");
}

function imgSrc(img: HTMLElement | null): string {
  if (!img) return "";
  // Prefer `src`: Cloudinary URLs pass through the loader unchanged. In
  // `srcset`, entries are "<url> <n>w" and Cloudinary URLs contain commas.
  const src = img.getAttribute("src");
  if (src && !src.startsWith("data:")) return originalImage(src);
  const entries = [...(img.getAttribute("srcset") ?? "").matchAll(/(\S+)\s+\d+w/g)].map((m) => m[1]);
  return originalImage(entries.pop() ?? "");
}

// ── React payload (props of client components, complete objects) ─────────

async function flightPayload(path: string): Promise<string> {
  const html = await get(path);
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string);
  return chunks.join("");
}

/** Find the first JSON array in the payload that starts with `[{"<key>":` and parse it. */
function arrayStartingWith(payload: string, key: string): unknown[] {
  const start = payload.indexOf(`[{"${key}":`);
  if (start < 0) throw new Error(`No array starting with "${key}" in the page payload`);
  let depth = 0;
  let inString = false;
  for (let i = start; i < payload.length; i++) {
    const c = payload[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) {
        // React escapes strings that start with "$" as "$$".
        return JSON.parse(payload.slice(start, i + 1), (_k, v) => (typeof v === "string" && v.startsWith("$$") ? v.slice(1) : v));
      }
    }
  }
  throw new Error(`Unterminated array for "${key}"`);
}

// ── Sources ────────────────────────────────────────────────────────────────

async function sitemapSlugs(kind: "hotels" | "tours"): Promise<string[]> {
  const xml = await get("/sitemap.xml");
  const re = new RegExp(`<loc>${SITE}/en/${kind}/([^<]+)</loc>`, "g");
  return [...xml.matchAll(re)].map((m) => m[1]);
}

async function hotels() {
  const slugs = await sitemapSlugs("hotels");
  const rows = [];
  for (const [i, slug] of slugs.entries()) {
    const { hotel } = JSON.parse(await get(`/api/hotels/${slug}`)) as { hotel: Record<string, unknown> };
    rows.push({ ...hotel, order: i });
  }
  return rows;
}

async function tours() {
  const slugs = await sitemapSlugs("tours");
  const listing = await page("/en/tours");
  const bestSellers = new Set(
    listing
      .querySelectorAll("a[href*='/tours/']")
      .filter((a) => /best seller/i.test(text(a)))
      .map((a) => a.getAttribute("href")!.split("/").pop()!),
  );

  const rows = [];
  for (const [order, slug] of slugs.entries()) {
    const per: Partial<Record<Locale, { title: string; summary: string; description: string; category: string; highlights: string[] }>> = {};
    let price = 0;
    let image = "";
    let durationHours = 1;
    let priceType: "person" | "group" = "person";

    for (const locale of LOCALES) {
      const doc = await page(`/${locale}/tours/${slug}`);
      const product = doc
        .querySelectorAll('script[type="application/ld+json"]')
        .flatMap((s) => [JSON.parse(s.textContent)].flat())
        .find((x: { "@type"?: string }) => x["@type"] === "Product") as
        | { name: string; description: string; category: string; image: string; offers: { price: number } }
        | undefined;
      if (!product) throw new Error(`No Product data on /${locale}/tours/${slug}`);

      const main = doc.querySelector("main") ?? doc;
      const description = text(main.querySelectorAll("p").find((p) => (p.getAttribute("class") ?? "").includes("mt-5 leading-relaxed text-muted")));
      const highlights = main
        .querySelectorAll("li")
        .filter((li) => (li.getAttribute("class") ?? "").includes("flex items-start gap-3"))
        .map((li) => text(li));

      per[locale] = { title: decode(product.name), summary: decode(product.description), description, category: decode(product.category), highlights };

      if (locale === "en") {
        price = product.offers.price;
        image = product.image;
        // Duration and price basis live in the stats row right under the title.
        const stats = text(doc.querySelector("h1")?.nextElementSibling);
        // Duration is the first item of the row ("8h", "2d"); text nodes are concatenated without spaces.
        const duration = /^(\d+)\s*(h|d)/.exec(stats);
        if (!duration) throw new Error(`No duration in the stats row of /en/tours/${slug}: "${stats}"`);
        durationHours = Number(duration[1]) * (duration[2] === "d" ? 24 : 1);
        priceType = /per group/i.test(stats) ? "group" : "person";
      }
    }

    const field = (k: "title" | "summary" | "description" | "category") =>
      localized(Object.fromEntries(LOCALES.map((l) => [l, per[l]?.[k] ?? ""])));
    const highlightCount = per.en?.highlights.length ?? 0;
    rows.push({
      slug,
      title: field("title"),
      summary: field("summary"),
      description: field("description"),
      category: field("category"),
      highlights: Array.from({ length: highlightCount }, (_, i) => localized(Object.fromEntries(LOCALES.map((l) => [l, per[l]?.highlights[i] ?? ""])))),
      price,
      priceType,
      durationHours,
      image,
      bestSeller: bestSellers.has(slug),
      order,
    });
  }
  return rows;
}

async function faqAndRoutes() {
  const payload = await flightPayload("/en");
  const faq = arrayStartingWith(payload, "question") as { question: Localized; answer: Localized }[];
  const routes = arrayStartingWith(payload, "from") as { from: string; to: string; price: number; category: string }[];
  return {
    faq: faq.map((f, order) => ({ question: localized(f.question), answer: localized(f.answer), order })),
    routes: routes.map((r, order) => ({ fromLabel: r.from, toLabel: r.to, price: r.price, category: r.category, order })),
  };
}

async function testimonials() {
  const quotes: Partial<Record<Locale, string[]>> = {};
  let base: { author: string; origin: string; rating: number }[] = [];
  for (const locale of LOCALES) {
    const figures = (await page(`/${locale}`)).querySelectorAll("figure").filter((f) => f.querySelector("blockquote"));
    quotes[locale] = figures.map((f) => text(f.querySelector("blockquote")).replace(/^“|”$/g, "").trim());
    if (locale === "en") {
      base = figures.map((f) => {
        const spans = f.querySelector("figcaption")?.querySelectorAll("span") ?? [];
        const stars = /(\d) out of 5/.exec(f.querySelector("[aria-label$='stars']")?.getAttribute("aria-label") ?? "");
        return { author: text(spans[0]), origin: text(spans[1]), rating: stars ? Number(stars[1]) : 5 };
      });
    }
  }
  return base.map((t, i) => ({ ...t, quote: localized(Object.fromEntries(LOCALES.map((l) => [l, quotes[l]?.[i] ?? ""]))), order: i }));
}

async function gallery() {
  const alts: Partial<Record<Locale, string[]>> = {};
  let base: { src: string; wide: boolean; tall: boolean }[] = [];
  for (const locale of LOCALES) {
    const grid = (await page(`/${locale}`)).querySelectorAll("div").find((d) => (d.getAttribute("class") ?? "").includes("auto-rows-[160px]"));
    const tiles = grid ? grid.childNodes.filter((n): n is HTMLElement => n instanceof Object && "tagName" in n && (n as HTMLElement).tagName === "DIV") : [];
    alts[locale] = tiles.map((t) => t.querySelector("img")?.getAttribute("alt") ?? "");
    if (locale === "en") {
      base = tiles.map((t) => {
        const cls = t.getAttribute("class") ?? "";
        return { src: imgSrc(t.querySelector("img")), wide: cls.includes("col-span-2"), tall: cls.includes("row-span-2") };
      });
    }
  }
  return base.map((g, i) => ({ ...g, alt: localized(Object.fromEntries(LOCALES.map((l) => [l, alts[l]?.[i] ?? ""]))), order: i }));
}

async function vehicles() {
  const per: Partial<Record<Locale, { className: string; features: string[] }[]>> = {};
  let base: { name: string; image: string; passengers: number; luggage: number }[] = [];
  for (const locale of LOCALES) {
    // Vehicle titles are exactly `h2.text-xl`; other h2s on the page are section headings.
    const cards = (await page(`/${locale}/vehicles`))
      .querySelectorAll("h2")
      .filter((h) => (h.getAttribute("class") ?? "").trim() === "text-xl")
      .map((h) => h.closest("article") ?? (h.parentNode?.parentNode as HTMLElement));
    per[locale] = cards.map((c) => ({
      // The class name is the badge laid over the photo.
      className: text(c.querySelectorAll("span").find((e) => (e.getAttribute("class") ?? "").includes("absolute top-3 start-3"))),
      features: c.querySelectorAll("li").map((li) => text(li).replace(/^·\s*/, "")),
    }));
    if (locale === "en") {
      base = cards.map((c) => {
        const body = text(c);
        return {
          name: text(c.querySelector("h2")),
          image: imgSrc(c.querySelector("img")),
          passengers: Number(/Passengers:\s*(\d+)/i.exec(body)?.[1] ?? 1),
          luggage: Number(/Luggage:\s*(\d+)/i.exec(body)?.[1] ?? 0),
        };
      });
    }
  }
  return base.map((v, i) => ({
    ...v,
    slug: v.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    className: localized(Object.fromEntries(LOCALES.map((l) => [l, per[l]?.[i]?.className ?? ""]))),
    features: (per.en?.[i]?.features ?? []).map((_, fi) => localized(Object.fromEntries(LOCALES.map((l) => [l, per[l]?.[i]?.features[fi] ?? ""])))),
    order: i,
  }));
}

async function aboutPage() {
  const milestonesPer: Partial<Record<Locale, { year: string; title: string; text: string }[]>> = {};
  const rolesPer: Partial<Record<Locale, string[]>> = {};
  let team: { name: string; image: string }[] = [];
  for (const locale of LOCALES) {
    const doc = await page(`/${locale}/about`);
    milestonesPer[locale] = doc
      .querySelectorAll("li")
      .filter((li) => li.querySelector("h3") && /^\d{4}/.test(text(li)))
      .map((li) => ({ year: /^\d{4}/.exec(text(li))![0], title: text(li.querySelector("h3")), text: text(li.querySelector("p")) }));
    const members = doc.querySelectorAll("h3").filter((h) => (h.getAttribute("class") ?? "").includes("text-lg leading-tight"));
    rolesPer[locale] = members.map((h) => text(h.nextElementSibling));
    if (locale === "en") {
      team = members.map((h) => {
        // The photo sits in the same <figure> as the name.
        return { name: text(h), image: imgSrc(h.closest("figure")?.querySelector("img") ?? null) };
      });
    }
  }
  return {
    milestones: (milestonesPer.en ?? []).map((m, i) => ({
      year: m.year,
      title: localized(Object.fromEntries(LOCALES.map((l) => [l, milestonesPer[l]?.[i]?.title ?? ""]))),
      text: localized(Object.fromEntries(LOCALES.map((l) => [l, milestonesPer[l]?.[i]?.text ?? ""]))),
      order: i,
    })),
    team: team.map((m, i) => ({ ...m, role: localized(Object.fromEntries(LOCALES.map((l) => [l, rolesPer[l]?.[i] ?? ""]))), order: i })),
  };
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (apply && !local && process.env.ALLOW_IMPORT !== "preprod") {
    throw new Error(`Refusing to write to ${url.hostname}: this fills a local database (or pre-prod with ALLOW_IMPORT=preprod).`);
  }

  console.log(`→ Reading public content from ${SITE}`);
  const [hotelRows, tourRows, { faq, routes }, testimonialRows, galleryRows, vehicleRows, about] = await Promise.all([
    hotels(),
    tours(),
    faqAndRoutes(),
    testimonials(),
    gallery(),
    vehicles(),
    aboutPage(),
  ]);

  const summary = {
    hotels: hotelRows.length,
    tours: tourRows.length,
    faq: faq.length,
    routes: routes.length,
    testimonials: testimonialRows.length,
    gallery: galleryRows.length,
    vehicles: vehicleRows.length,
    team: about.team.length,
    milestones: about.milestones.length,
  };
  console.table(summary);

  // Sanity checks: refuse to write a half-parsed copy over good local data.
  const problems: string[] = [];
  if (summary.hotels === 0 || summary.tours === 0) problems.push("no hotels or tours parsed");
  for (const t of tourRows) if (!t.image || !t.price || !t.description.en) problems.push(`tour ${t.slug} incomplete`);
  for (const g of galleryRows) if (!g.src) problems.push("gallery image without src");
  for (const v of vehicleRows) if (!v.image || !v.name || !v.className.en) problems.push(`vehicle "${v.name}" incomplete`);
  for (const m of about.team) if (!m.image) problems.push(`team member "${m.name}" has no photo`);
  const images = [
    ...hotelRows.map((h) => String((h as { image?: unknown }).image ?? "")),
    ...tourRows.map((t) => t.image),
    ...galleryRows.map((g) => g.src),
    ...vehicleRows.map((v) => v.image),
    ...about.team.map((m) => m.image),
  ];
  for (const src of images) if (!/^https:\/\//.test(src)) problems.push(`image is not an absolute URL: ${src.slice(0, 80)}`);
  if (problems.length) throw new Error(`Parsed content looks wrong — nothing written:\n - ${problems.join("\n - ")}`);

  if (!apply) {
    console.log("Dry run only. Re-run with --yes to replace the local content tables.");
    const preview = {
      tours: tourRows.map((t) => [t.slug, `${t.durationHours}h`, t.priceType, t.price, t.bestSeller, t.highlights.length]),
      gallery: galleryRows.map((g) => g.src.slice(0, 95)),
      vehicles: vehicleRows.map((v) => [v.name, v.className.en, v.passengers, v.luggage, v.image.slice(0, 60)]),
      team: about.team.map((m) => [m.name, m.image.slice(0, 60)]),
      hotels: (hotelRows as unknown as { slug: string; priceCouple: number; stars: number; images?: unknown[] }[]).map((h) => [h.slug, h.priceCouple, h.stars, h.images?.length ?? 0]),
    };
    console.log(JSON.stringify(preview, null, 1));
    return;
  }

  const db = new PrismaClient();
  const json = (v: unknown) => v as Prisma.InputJsonValue;
  await db.$transaction(async (tx) => {
    await tx.hotel.deleteMany();
    await tx.tour.deleteMany();
    await tx.faqItem.deleteMany();
    await tx.route.deleteMany();
    await tx.testimonial.deleteMany();
    await tx.galleryImage.deleteMany();
    await tx.vehicle.deleteMany();
    await tx.teamMember.deleteMany();
    await tx.milestone.deleteMany();

    // One bulk insert, like the other tables. create() would read every row
    // back (a large reply per hotel); over a slow or fragile link to a remote
    // database that is the step that breaks, and it is 21 round trips instead of 1.
    await tx.hotel.createMany({
      data: (hotelRows as Record<string, unknown>[]).map((h) => ({
        slug: String(h.slug),
        name: json(h.name),
        location: String(h.location ?? ""),
        description: json(h.description),
        image: String(h.image),
        images: json(h.images ?? []),
        ...(h.address ? { address: json(h.address) } : {}),
        amenities: json(h.amenities ?? []),
        priceSingle: Number(h.priceSingle ?? 0),
        priceCouple: Number(h.priceCouple ?? 0),
        priceTriple: Number(h.priceTriple ?? 0),
        priceQuadruple: Number(h.priceQuadruple ?? 0),
        stars: Number(h.stars ?? 0),
        order: Number(h.order),
      })),
    });
    await tx.tour.createMany({ data: tourRows.map((t) => ({ ...t, title: json(t.title), summary: json(t.summary), description: json(t.description), category: json(t.category), highlights: json(t.highlights) })) });
    await tx.faqItem.createMany({ data: faq.map((f) => ({ ...f, question: json(f.question), answer: json(f.answer) })) });
    await tx.route.createMany({ data: routes });
    await tx.testimonial.createMany({ data: testimonialRows.map((t) => ({ ...t, quote: json(t.quote) })) });
    await tx.galleryImage.createMany({ data: galleryRows.map((g) => ({ ...g, alt: json(g.alt) })) });
    await tx.vehicle.createMany({ data: vehicleRows.map((v) => ({ ...v, className: json(v.className), features: json(v.features) })) });
    await tx.teamMember.createMany({ data: about.team.map((m) => ({ ...m, role: json(m.role) })) });
    await tx.milestone.createMany({ data: about.milestones.map((m) => ({ ...m, title: json(m.title), text: json(m.text) })) });
  }, { timeout: 60_000 });
  await db.$disconnect();
  console.log("✓ Local content replaced with the live site's public content.");
}

main().catch((error) => {
  console.error(`✗ ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
