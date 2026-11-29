/**
 * Image helpers. Every content image is a Cloudinary URL or a same-origin
 * /public asset (AGENTS.md rule 1) — there is deliberately no stock-photo helper.
 */

/** Tiny blurred data URI used as a graceful loading placeholder. */
export const BLUR_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iNjciPjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iNjciIGZpbGw9IiNmMmYyZjIiLz48L3N2Zz4=";

/** Shown in place of any photo that is not ours (see contentImage). */
export const PHOTO_PENDING = "/images/photo-pending.svg";

/** True for images we host: Cloudinary uploads or same-origin /public files. */
export function isOurImage(src: string | null | undefined): src is string {
  return typeof src === "string" && (src.startsWith("/") || /^https:\/\/res\.cloudinary\.com\//i.test(src));
}

/**
 * Enforces AGENTS.md rule 1 at render time: a third-party image URL that got
 * into the database is replaced by a neutral placeholder instead of being
 * loaded from someone else's server (which can hang the page, vanish, or log
 * our visitors). `npm run images:verify` and Admin → System check list them
 * so they get re-uploaded.
 */
export function contentImage(src: string | null | undefined): string {
  return isOurImage(src) ? src : PHOTO_PENDING;
}

/** Photo lists keep only our images (a gallery simply shows fewer). */
export function contentImages(list: string[]): string[] {
  return list.filter(isOurImage);
}
