import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind classes conditionally, resolving conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** A string translated into every supported locale (used for CMS-style data). */
export type Localized = {
  en: string;
  tr: string;
  ar: string;
  /** Optional so existing {en,tr,ar} seed data stays valid; falls back to en. */
  fr?: string;
};

/** Pick the correct translation for `locale`, falling back to English. */
export function localize(value: Localized, locale: string): string {
  return value[locale as keyof Localized] ?? value.en;
}

/**
 * Editorial text as the interface shows it: emoji and pictographs pasted into
 * content (✅ 🌳 👇) are dropped and the spacing they leave is collapsed. The
 * stored content is untouched; this only governs display, so the site stays
 * consistent whatever is typed in the admin.
 */
export function plainText(value: string): string {
  return value
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}‍️⃣]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,.;:!?])/g, "$1")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim();
}

/** Format a price using the visitor's locale and the configured currency. */
export function formatPrice(
  amount: number,
  locale: string,
  currency = "EUR",
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** URL-friendly slug from arbitrary text. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
