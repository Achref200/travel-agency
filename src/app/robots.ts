import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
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
