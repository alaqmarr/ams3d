import { ImageResponse } from "next/og";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function TrackOrderOgImage() {
  const config = await getSiteConfig();
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const logoDataUri = await loadImageAsDataUri(
    config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg",
    120,
    120
  );

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow="Order Tracker"
        title="Track Your Custom 3D Print Order"
        subtitle="Check order updates from design check and printing to delivery."
        domain={`${domain}/track-order`}
        logoDataUri={logoDataUri}
        tags={["Order Placed", "Printing & Check", "Shipped"]}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
