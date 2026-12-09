import { ImageResponse } from "next/og";
import { getProductById } from "@/lib/catalog";
import {
  getMicrositeBySubdomain,
  getRootDomainFromSiteUrl,
} from "@/lib/microsites";
import { formatMoney } from "@/lib/format";
import { BrandedOgCard } from "@/lib/og-template";
import { loadImageAsDataUri } from "@/lib/seo";
import { getSiteConfig } from "@/lib/settings";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function HeroMicrositeOgImage({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}) {
  const { subdomain } = await params;
  const [ms, config] = await Promise.all([
    getMicrositeBySubdomain(subdomain),
    getSiteConfig(),
  ]);

  const product = ms ? await getProductById(ms.productId) : null;
  const rootDomain = getRootDomainFromSiteUrl(config.seo.siteUrl);
  const displayHost = ms
    ? ms.customDomain || `${ms.subdomain}.${rootDomain}`
    : rootDomain;

  const title =
    ms?.heroHeadline || ms?.title || product?.name || config.brand.businessName;
  const subtitle =
    ms?.heroSubheadline ||
    product?.shortDescription ||
    "Custom 3D printed to order in India.";
  const coverUrl =
    ms?.heroImageUrl ||
    product?.images[0]?.url ||
    "/showcase/desk-nameplate.jpg";

  const [logoDataUri, photoDataUri] = await Promise.all([
    loadImageAsDataUri(
      config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg",
      120,
      120
    ),
    loadImageAsDataUri(coverUrl, 540, 620),
  ]);

  const currency = config.brand.currencySymbol || "₹";
  const priceBadge = product
    ? formatMoney(product.basePricePaise, currency)
    : undefined;
  const compareAtBadge =
    product?.compareAtPricePaise &&
    product.compareAtPricePaise > product.basePricePaise
      ? formatMoney(product.compareAtPricePaise, currency)
      : undefined;

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow={ms?.promoBadge || ms?.eyebrow || "Featured Product"}
        title={title}
        subtitle={subtitle}
        domain={displayHost}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        priceBadge={priceBadge}
        compareAtBadge={compareAtBadge}
        tags={ms?.promoCouponCode ? [`Code: ${ms.promoCouponCode}`] : []}
        accentColor={ms?.themeAccent || config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
