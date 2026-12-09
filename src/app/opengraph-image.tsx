import { ImageResponse } from "next/og";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function OpenGraphImage() {
  const config = await getSiteConfig();
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const [logoDataUri, photoDataUri] = await Promise.all([
    loadImageAsDataUri(config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg", 120, 120),
    loadImageAsDataUri("/showcase/hero-studio.jpg", 540, 620),
  ]);

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow="Custom 3D Printing"
        title={config.homepage.heroTitle}
        subtitle={config.homepage.heroSubtitle}
        domain={domain}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        tags={[
          "Custom Names & Logos",
          "Multi-Color PLA / PETG",
          "India-Wide Delivery",
        ]}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
