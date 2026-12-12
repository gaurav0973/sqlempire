import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Search engines may read the home page. The rest needs sign-in, and the dashboard and API are off limits. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/api/", "/profile"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
