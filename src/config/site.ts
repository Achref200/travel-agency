/**
 * ============================================================================
 *  SITE CONFIGURATION — SINGLE SOURCE OF TRUTH
 * ============================================================================
 *
 *  👉  To rename the whole platform, change ONLY the `SITE_NAME` value below.
 *      It propagates to the header, footer, page titles, SEO metadata,
 *      structured data (JSON-LD), emails and every translated string that
 *      references the brand.
 *
 *  Everything a non-developer might need to tweak (brand, contact details,
 *  social links, pricing currency, deployment domain) lives in this file.
 * ============================================================================
 */

/** The one variable to change when the brand name is decided. */
export const SITE_NAME = "Marwen Travel";

/**
 * Production domain (no trailing slash). Used for canonical URLs & sitemaps.
 *
 * Reads `NEXT_PUBLIC_SITE_URL` (inlined at build time) so pre-prod and local
 * builds emit their own canonicals. The fallback is the canonical production
 * host — apex, not www (www redirects to it, see next.config.mjs).
 */
export const SITE_DOMAIN = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://marwentravel.com"
).replace(/\/+$/, "");

/**
 * True only for the live site. Pre-prod, previews and local builds must never
 * be indexed (duplicate content competing with the real site): robots.txt
 * and an X-Robots-Tag header shut them out whatever the hosting protection.
 */
export const IS_PRODUCTION_SITE = new URL(SITE_DOMAIN).hostname === "marwentravel.com";

export type Locale = "en" | "tr" | "ar" | "fr";

export const siteConfig = {
  /** Short brand name shown in the UI. */
  name: SITE_NAME,
  /** Full legal / registered company name (footer, contracts, invoices). */
  legalName: SITE_NAME,
  /** Canonical production URL. */
  url: SITE_DOMAIN,
  /** ISO founding year — used in the footer copyright. */
  foundedYear: 2024,
  /**
   * Official registrations agencies check before working with a DMC. Shown
   * (footer, partner page) only once filled — never invent a number here.
   * Fill with the exact values from Marwen's certificates.
   */
  credentials: {
    /** TÜRSAB licence, e.g. "A-12345". */
    tursab: null as string | null,
    /** Ministry of Culture and Tourism registration number. */
    ministry: null as string | null,
    /** IATA code, if accredited. */
    iata: null as string | null,
  },
  /** Currency used across pricing (partner prices, balances, deposits). */
  currency: "TND",
  /** Old website booking requests carried a price estimate in euros; shown with this label. */
  legacyLeadCurrency: "EUR",
  currencySymbol: "DT",

  /** Contact details — used in header CTA, footer, contact page & JSON-LD. */
  contact: {
    phone: "+905013476409",
    /** The same number grouped the way it is read aloud (display only; links use `phone`). */
    phoneDisplay: "+90 501 347 64 09",
    /** Digits only, international format — used to build wa.me links. */
    whatsapp: "+905013476409",
    email: "contact@marwentravel.com",
    address: {
      line1: "Istanbul Airport (IST), Arrivals",
      district: "Tayakadın, Arnavutköy",
      city: "Istanbul",
      country: "Türkiye",
      postalCode: "34283",
    },
    /** Google Maps embed / directions link. */
    mapUrl: "https://maps.google.com/?q=Istanbul+Airport",
    /** Latitude / longitude for LocalBusiness structured data. */
    geo: { lat: 41.2753, lng: 28.7519 },
  },

  /** Public social profiles. Empty string = hidden. */
  social: {
    instagram: "https://www.instagram.com/marwen_travel_officiel",
    facebook: "https://www.facebook.com/",
    tripadvisor: "https://www.tripadvisor.com/",
    x: "",
    youtube: "",
  },

  /** Operating hours (shown on contact page & used for JSON-LD). */
  hours: "24/7",
} as const;

/** Business WhatsApp number as digits only — the form wa.me and the Cloud API expect. */
export const whatsappDigits = siteConfig.contact.whatsapp.replace(/\D/g, "");

/** Pre-built WhatsApp deep link with an optional greeting message. */
export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${whatsappDigits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** WhatsApp deep link to a specific number (digits only), with optional text. */
export function whatsappLinkTo(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, "");
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Pre-built tel: link (strips spaces). */
export function telLink(): string {
  return `tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`;
}

/** Absolute URL helper for canonical / OG tags. */
export function absoluteUrl(path = ""): string {
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}
