/**
 * Custom Next.js image loader backed by Cloudinary.
 *
 * Configured globally via `next.config.mjs` (`images.loaderFile`), so every
 * `<Image />` in the app is automatically optimised.
 *
 * Behaviour:
 *  - Local assets (`/foo.jpg`) are returned untouched.
 *  - Cloudinary URLs get a width-bound transformation (f_auto, q_auto).
 *  - Bare public IDs are delivered through `upload` delivery.
 *  - Any other remote URL is returned unchanged. The `fetch` delivery type
 *    is deliberately never used: it would let the account proxy arbitrary
 *    images. Content images must be Cloudinary uploads (AGENTS.md rule 1,
 *    checked by `npm run images:verify`).
 *  - Without a cloud name, the original URL is returned so the site still
 *    works in local dev / before Cloudinary is provisioned.
 */
type LoaderArgs = {
  src: string;
  width: number;
  quality?: number;
};

// Lowercased to match the upload side — see src/lib/cloudinary.ts.
const CLOUD_NAME = (process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "")
  .trim()
  .toLowerCase();

export default function cloudinaryLoader({
  src,
  width,
  quality,
}: LoaderArgs): string {
  // Local/static assets: serve as-is.
  if (src.startsWith("/") || src.startsWith("data:") || src.startsWith("blob:")) {
    return src;
  }

  const q = quality ?? "auto";
  const transforms = `f_auto,q_${q},w_${width},c_limit,dpr_auto`;

  // No Cloudinary configured yet → return the source URL unchanged.
  if (!CLOUD_NAME) {
    return src;
  }

  const base = `https://res.cloudinary.com/${CLOUD_NAME}/image`;

  // Already a Cloudinary URL → leave it (avoid double-wrapping).
  if (src.includes("res.cloudinary.com")) {
    return src;
  }

  // Any other remote asset: served as-is, never proxied (see above).
  if (/^https?:\/\//.test(src)) {
    return src;
  }

  // Otherwise treat it as an uploaded public ID.
  const publicId = src.replace(/^\/+/, "");
  return `${base}/upload/${transforms}/${publicId}`;
}
