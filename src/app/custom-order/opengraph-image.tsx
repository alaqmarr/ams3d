import { ImageResponse } from "next/og";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function CustomOrderOgImage() {
  const config = await getSiteConfig();
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const [logoDataUri, photoDataUri] = await Promise.all([
    loadImageAsDataUri(config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg", 120, 120),
    loadImageAsDataUri("/showcase/modular-caddy.jpg", 540, 620),
  ]);

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow="Bespoke & Bulk Studio"
        title="Request a Custom 3D Print Quote"
        subtitle="Upload STL, 3MF, or logo artwork for engineering review, multi-color printing, and itemized pricing."
        domain={`${domain}/custom-order`}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        tags={["STL / 3MF Ready", "Team & Event Batches", "WhatsApp Direct"]}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
