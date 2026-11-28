import createNextIntlPlugin from "next-intl/plugin";

// Hostinger's builder caps threads per account: native tools that size their
// pools from the CPU count abort with "OS can't spawn worker thread" (os error
// 11). Workers inherit these, so set them before the build forks anything.
process.env.TOKIO_WORKER_THREADS ??= "1";
process.env.RAYON_NUM_THREADS ??= "1";
process.env.UV_THREADPOOL_SIZE ??= "2";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Plain JavaScript on purpose (not next.config.ts): Next reads it without
 * compiling it first, so the build does not depend on the native SWC
 * compiler loading on Hostinger's build machine. Types are kept via JSDoc.
 *
 * @type {import("next").NextConfig}
 */
const nextConfig = {
  images: {
    // All <Image /> requests are routed through the Cloudinary loader so that
    // remote assets are automatically resized, compressed (q_auto) and served
    // in modern formats (f_auto: AVIF/WebP) from Cloudinary's global CDN.
    // Falls back to the original URL when no cloud name is configured.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },

  // Strip the `X-Powered-By: Next.js` header.
  poweredByHeader: false,

  // Trailing slashes off for canonical consistency.
  trailingSlash: false,

  experimental: {
    // Only ship the icons that are actually imported.
    optimizePackageImports: ["lucide-react"],
  },

  async redirects() {
    /**
     * English used to live at bare paths (/tours) before locales were always
     * prefixed. Redirect the old URLs permanently so existing links and search
     * rankings follow to /en/…. Only content routes are listed — /admin, /api
     * and the metadata routes must never be rewritten.
     */
    const contentRoutes = [
      "tours", "hotels", "vehicles", "about", "partners",
      "meeting-points", "faq", "contact", "legal",
    ];

    const legacyEnglish = contentRoutes.map((route) => ({
      source: `/${route}/:path*`,
      destination: `/en/${route}/:path*`,
      permanent: true,
    }));

    /**
     * One canonical host. `www.` used to answer 200 with an apex canonical, so
     * crawlers indexed two copies of every page. Matching on the host header
     * keeps this domain-agnostic: pre-prod and localhost never match.
     */
    const apexHost = {
      source: "/:path*",
      has: [{ type: "host", value: "www\\.(?<apex>.+)" }],
      destination: "https://:apex/:path*",
      permanent: true,
    };

    /**
     * The site no longer takes bookings from the public, and "For business"
     * became the partner programme. Old URLs (indexed, bookmarked, in emails)
     * go to the partner page permanently.
     */
    const retired = ["booking", "business"].flatMap((page) => [
      { source: `/:locale(en|tr|ar|fr)/${page}`, destination: "/:locale/partners", permanent: true },
      { source: `/${page}`, destination: "/en/partners", permanent: true },
    ]);

    return [apexHost, ...retired, ...legacyEnglish];
  },

  async headers() {
    /**
     * Public pages are identical for every visitor, so let the CDN serve them
     * and only fall through to Node once a minute. Without this Hostinger marks
     * every request DYNAMIC and each visitor costs a render plus a DB trip —
     * the reason traffic spikes turned into 504s. `stale-while-revalidate`
     * means the edge keeps serving instantly while it refreshes in the
     * background, so visitors never wait on a cold render.
     *
     * Trade-off: admin edits can take up to `s-maxage` to appear publicly.
     */
    const publicPageCache = {
      key: "Cache-Control",
      value: "public, s-maxage=60, stale-while-revalidate=600",
    };
    /** Private surfaces must never appear in search results, even if linked. */
    const noIndex = { key: "X-Robots-Tag", value: "noindex, nofollow" };
    /** Anything user-specific or mutating must never be stored anywhere. */
    const noStore = {
      key: "Cache-Control",
      value: "private, no-store, max-age=0, must-revalidate",
    };

    // Anything that is not the live site (pre-prod, previews) is never indexed.
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://marwentravel.com";
    const isProductionSite = new URL(siteUrl).hostname === "marwentravel.com";
    const preprodNoIndex = isProductionSite ? [] : [{ source: "/:path*", headers: [noIndex] }];

    return [
      ...preprodNoIndex,
      // Order matters: the first matching source wins per header key.
      // Only authenticated and liveness endpoints are forced no-store; public
      // read-only routes set their own policy. Everything else here is POST,
      // which is never cached anyway.
      { source: "/api/admin/:path*", headers: [noStore] },
      { source: "/api/health", headers: [noStore] },
      { source: "/admin/:path*", headers: [noStore, noIndex] },
      { source: "/partner/:path*", headers: [noStore, noIndex] },
      { source: "/partner", headers: [noStore, noIndex] },
      { source: "/v/:path*", headers: [noStore, noIndex] },
      // Preloaded on every page by the header. The name is not content-hashed,
      // so cache for a day rather than `immutable` — a replaced logo still
      // propagates. It previously went out with max-age=0.
      {
        source: "/logo.jpg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      { source: "/:locale(en|tr|ar|fr)", headers: [publicPageCache] },
      { source: "/:locale(en|tr|ar|fr)/:path*", headers: [publicPageCache] },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};

// Build in one process with one worker, for the same thread cap.
nextConfig.experimental = {
  ...nextConfig.experimental,
  cpus: 1,
  workerThreads: false,
  webpackBuildWorker: false,
};

export default withNextIntl(nextConfig);
