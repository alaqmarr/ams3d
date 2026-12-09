import type { MetadataRoute } from "next";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const config = await getSiteConfig();
  const baseUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products", "/cultural", "/custom-order", "/track-order", "/contact", "/llms.txt"],
        disallow: ["/admin", "/setup", "/api", "/checkout"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
