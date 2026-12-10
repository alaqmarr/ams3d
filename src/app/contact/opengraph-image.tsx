import { ImageResponse } from "next/og";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function ContactOgImage() {
  const config = await getSiteConfig();
  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const logoDataUri = await loadImageAsDataUri(
    config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg",
    120,
    120
  );

  const locationParts = [
    config.contact.addressLine,
    config.contact.city,
    config.contact.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow={config.contact.city || "Contact"}
        title={`Contact ${config.brand.businessName}`}
        subtitle={`${locationParts}. ${config.contact.hoursWeekday}`}
        domain={`${domain}/contact`}
        logoDataUri={logoDataUri}
        tags={[config.contact.email, config.contact.phone, "Local Pickup by Appointment"]}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
