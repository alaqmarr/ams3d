import { ImageResponse } from "next/og";
import { getActiveProducts } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function CulturalOgImage() {
  const [config, products] = await Promise.all([
    getSiteConfig(),
    getActiveProducts({ culturalOnly: true }),
  ]);
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const coverUrl =
    config.cultural.heroImageUrl ||
    products.find((p) => p.images[0]?.url)?.images[0]?.url ||
    "/showcase/cultural-plaque.jpg";
  const [logoDataUri, photoDataUri] = await Promise.all([
    loadImageAsDataUri(config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg", 120, 120),
    loadImageAsDataUri(coverUrl, 540, 620),
  ]);

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow={config.cultural.eyebrow || "All Faiths & Heritage"}
        title={config.cultural.heroTitle || "Cultural & faith-inspired 3D prints"}
        subtitle={
          config.cultural.heroSubtitle ||
          "Custom calligraphy frames, sacred symbols, lanterns, and family entrance plaques across all traditions."
        }
        domain={`${domain}/cultural`}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        tags={(config.cultural.traditions || []).slice(0, 3).map((t) => t.label)}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
