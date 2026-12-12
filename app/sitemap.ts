import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Only the home page is open to visitors who are not signed in, so it is the only page listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE.url, changeFrequency: "weekly", priority: 1 }];
}
