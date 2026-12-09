import { ImageResponse } from "next/og";
import { getProductBySlug } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { getSiteConfig } from "@/lib/settings";
import { loadImageAsDataUri, resolveBaseUrl } from "@/lib/seo";
import { BrandedOgCard } from "@/lib/og-template";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function ProductDetailOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, config] = await Promise.all([
    getProductBySlug(slug),
    getSiteConfig(),
  ]);

  const domain = resolveBaseUrl(config.seo.siteUrl).replace(/^https?:\/\//, "");
  const currency = config.brand.currencySymbol || "₹";
  const logoDataUri = await loadImageAsDataUri(
    config.brand.logoDarkUrl || "/brand/ams3d-logo-dark.jpg",
    120,
    120
  );

  if (!product) {
    return new ImageResponse(
      (
        <BrandedOgCard
          businessName={config.brand.businessName}
          eyebrow="Custom 3D Print"
          title={config.seo.metaTitle}
          subtitle={config.seo.metaDescription}
          domain={domain}
          logoDataUri={logoDataUri}
          accentColor={config.theme.accent || "#EA5B0C"}
        />
      ),
      { ...size }
    );
  }

  const photoDataUri = await loadImageAsDataUri(
    product.images[0]?.url || "/showcase/hero-studio.jpg",
    540,
    620
  );

  const tags: string[] = [];
  if (product.isCustomizable) tags.push("Customizable Text / Colors");
  tags.push(`${product.leadTimeDays} Day Dispatch`);
  if (product.colors.length > 0) tags.push(`${product.colors.length} Filament Colors`);

  return new ImageResponse(
    (
      <BrandedOgCard
        businessName={config.brand.businessName}
        eyebrow={product.isCultural ? config.cultural.navLabel || "Cultural Edition" : product.categoryName}
        title={product.name}
        subtitle={product.shortDescription || product.description || config.brand.tagline}
        domain={`${domain}/products/${product.slug}`}
        logoDataUri={logoDataUri}
        photoDataUri={photoDataUri}
        priceBadge={formatMoney(product.basePricePaise, currency)}
        compareAtBadge={
          product.compareAtPricePaise &&
          product.compareAtPricePaise > product.basePricePaise
            ? formatMoney(product.compareAtPricePaise, currency)
            : undefined
        }
        tags={tags}
        accentColor={config.theme.accent || "#EA5B0C"}
      />
    ),
    { ...size }
  );
}
