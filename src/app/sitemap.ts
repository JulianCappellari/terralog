import type { MetadataRoute } from "next";
import { isPreview, siteOrigin } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPreview || !siteOrigin) return [];
  return ["/", "/acerca"].map((path) => ({ url: new URL(path, siteOrigin).href }));
}
