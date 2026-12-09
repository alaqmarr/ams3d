import type { MetadataRoute } from "next";
import { getActiveProducts } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [config, products] = await Promise.all([
    getSiteConfig(),
    getActiveProducts(),
  ]);

  const baseUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, priority: 1.0, changeFrequency: "daily" },
    { url: `${baseUrl}/products`, lastModified: now, priority: 0.9, changeFrequency: "daily" },
    { url: `${baseUrl}/cultural`, lastModified: now, priority: 0.9, changeFrequency: "daily" },
    { url: `${baseUrl}/custom-order`, lastModified: now, priority: 0.8, changeFrequency: "weekly" },
    { url: `${baseUrl}/track-order`, lastModified: now, priority: 0.6, changeFrequency: "weekly" },
    { url: `${baseUrl}/contact`, lastModified: now, priority: 0.7, changeFrequency: "monthly" },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${baseUrl}/products/${p.slug}`,
    lastModified: now,
    priority: 0.85,
    changeFrequency: "weekly",
  }));

  return [...staticRoutes, ...productRoutes];
}
