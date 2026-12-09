import { ImageResponse } from "next/og";
import { getActiveProducts, getActiveCategories } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function ProductsOgImage() {
  const [config, products, categories] = await Promise.all([
    getSiteConfig(),
    getActiveProducts(),
    getActiveCategories(),
  ]);
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const coverUrl =
    products.find((p) => p.images[0]?.url)?.images[0]?.url ||
    "/showcase/desk-nameplate.jpg";
  const [logoDataUri, photoDataUri] = await Promise.all([
    loadImageAsDataUri(config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg", 120, 120),
    loadImageAsDataUri(coverUrl, 540, 620),
  ]);

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow={`${products.length} Custom Editions`}
        title="Custom 3D Print Catalog"
        subtitle="Configure custom names, filament colors, sizes, and studio finishes printed to order."
        domain={`${domain}/products`}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        tags={categories.slice(0, 3).map((c) => c.name)}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
