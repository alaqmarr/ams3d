import type { MetadataRoute } from "next";
import { getActiveProducts } from "@/lib/catalog";
import {
  getActiveMicrosites,
  getMicrositePrimaryUrl,
  getRootDomainFromSiteUrl,
} from "@/lib/microsites";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [config, products, microsites] = await Promise.all([
    getSiteConfig(),
    getActiveProducts(),
    getActiveMicrosites(),
  ]);

  const baseUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, priority: 1.0, changeFrequency: "daily" },
    { url: `${baseUrl}/products`, lastModified: now, priority: 0.9, changeFrequency: "daily" },
    ...(config.cultural.enabled
      ? [{ url: `${baseUrl}/cultural`, lastModified: now, priority: 0.9, changeFrequency: "daily" as const }]
      : []),
    { url: `${baseUrl}/custom-order`, lastModified: now, priority: 0.8, changeFrequency: "weekly" },
    { url: `${baseUrl}/track-order`, lastModified: now, priority: 0.6, changeFrequency: "weekly" },
    { url: `${baseUrl}/contact`, lastModified: now, priority: 0.7, changeFrequency: "monthly" },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => {
    const absImages = p.images
      .map((img) =>
        img.url.startsWith("http")
          ? img.url
          : `${baseUrl}${img.url.startsWith("/") ? "" : "/"}${img.url}`
      )
      .slice(0, 5);
    return {
      url: `${baseUrl}/products/${p.slug}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
      priority: 0.85,
      changeFrequency: "weekly",
      images: absImages.length > 0 ? absImages : [`${baseUrl}/products/${p.slug}/opengraph-image`],
    };
  });

  const rootDomain = getRootDomainFromSiteUrl(config.seo.siteUrl);
  const micrositeRoutes: MetadataRoute.Sitemap = microsites.map((ms) => ({
    url: getMicrositePrimaryUrl(ms, rootDomain),
    lastModified: now,
    priority: 0.9,
    changeFrequency: "weekly",
  }));

  return [...staticRoutes, ...productRoutes, ...micrositeRoutes];
}
