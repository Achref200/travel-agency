/**
 * Primary navigation. `key` maps to the `Nav` message namespace.
 * The site sells only through partner agencies, so the header leads with the
 * catalogue and the partner entry points; FAQ, meeting points and legal pages
 * live in the footer.
 */
export const mainNav = [
  { key: "hotels", href: "/hotels" },
  { key: "tours", href: "/tours" },
  { key: "vehicles", href: "/vehicles" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
] as const;

export type NavKey = (typeof mainNav)[number]["key"];

/** The partner space is not localized, so it is linked with a plain href. */
export const PARTNER_SIGN_IN = "/partner/login";
