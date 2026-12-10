import type { MetadataRoute } from "next";
import { isPreview, siteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: !isPreview && siteOrigin ? `${siteOrigin}/sitemap.xml` : undefined,
  };
}
