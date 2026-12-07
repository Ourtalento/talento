import type { MetadataRoute } from "next";
import { SITE } from "../lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or transactional pages. (The admin area is kept out with
      // noindex instead, so its address isn't published here.)
      disallow: ["/api/", "/dashboard", "/coach", "/checkout", "/start", "/setup-account", "/my-programme"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
