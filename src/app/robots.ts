import type { MetadataRoute } from "next";
import { IS_PRODUCTION_SITE, siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  // Pre-prod and local builds: nothing to index.
  if (!IS_PRODUCTION_SITE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private surfaces. Legal pages stay crawlable: they are linked from
      // every page and "/legal/" no longer matched the locale-prefixed URLs.
      disallow: ["/api/", "/admin", "/partner", "/v/"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
