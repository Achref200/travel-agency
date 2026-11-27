import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Match all pathnames except for:
  // - API routes (/api, /trpc)
  // - the admin dashboard (/admin) and partner space (/partner) — not localized
  // - voucher QR links (/v/<code>) — must resolve without a locale redirect
  //   ("v/" keeps the slash so /vehicles is still localized)
  // - Next.js internals and metadata routes (/_next, /_vercel, /icon, etc.)
  // - files with an extension (e.g. favicon.ico, images, robots.txt)
  matcher: "/((?!api|trpc|admin|partner|v/|_next|_vercel|icon|apple-icon|opengraph-image|twitter-image|.*\\..*).*)",
};
