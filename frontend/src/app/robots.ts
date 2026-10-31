import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Personal and transactional pages have nothing for search engines.
      disallow: ["/account", "/cart", "/checkout", "/orders", "/pos", "/login", "/register", "/forgot-password", "/reset-password", "/api/", "/admin/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
