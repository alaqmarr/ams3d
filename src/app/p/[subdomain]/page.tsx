import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HeroMicrositeClient } from "@/components/storefront/HeroMicrositeClient";
import { getProductById } from "@/lib/catalog";
import { getPublicMetaPixelId } from "@/lib/meta";
import {
  getMicrositeBySubdomain,
  getMicrositePrimaryUrl,
  getRootDomainFromSiteUrl,
} from "@/lib/microsites";
import { clampDescription, getPriceValidUntilDate, resolveBaseUrl } from "@/lib/seo";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}): Promise<Metadata> {
  const { subdomain } = await params;
  const [ms, config] = await Promise.all([
    getMicrositeBySubdomain(subdomain),
    getSiteConfig(),
  ]);
  if (!ms) return { title: "Not found" };

  const product = await getProductById(ms.productId);
  if (!product || !product.active) return { title: "Not found" };

  const rootDomain = getRootDomainFromSiteUrl(config.seo.siteUrl);
  const primaryUrl = getMicrositePrimaryUrl(ms, rootDomain);
  const title = ms.seoTitle || ms.heroHeadline || ms.title || product.name;
  const description = clampDescription(
    ms.seoDescription || ms.heroSubheadline || product.shortDescription,
    product.description
  );
  const ogImg = `${primaryUrl}/opengraph-image`;

  return {
    title: `${title} | ${config.brand.businessName}`,
    description,
    alternates: { canonical: primaryUrl },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: primaryUrl,
      siteName: config.brand.businessName,
      title,
      description,
      images: [{ url: ogImg, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function HeroMicrositePage({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}) {
  const { subdomain } = await params;
  const [ms, config, pixelId] = await Promise.all([
    getMicrositeBySubdomain(subdomain),
    getSiteConfig(),
    getPublicMetaPixelId(),
  ]);
  if (!ms) notFound();

  const product = await getProductById(ms.productId);
  if (!product || !product.active) notFound();

  const mainStoreUrl = resolveBaseUrl(config.seo.siteUrl);
  const rootDomain = getRootDomainFromSiteUrl(config.seo.siteUrl);
  const primaryUrl = getMicrositePrimaryUrl(ms, rootDomain);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: ms.heroSubheadline || product.description || product.shortDescription,
    sku: product.sku,
    url: primaryUrl,
    image: (ms.heroImageUrl ? [ms.heroImageUrl] : []).concat(
      product.images.map((i) =>
        i.url.startsWith("http") ? i.url : `${mainStoreUrl}${i.url.startsWith("/") ? "" : "/"}${i.url}`
      )
    ),
    brand: { "@type": "Brand", name: config.brand.businessName },
    offers: {
      "@type": "Offer",
      priceCurrency: config.brand.currencyCode || "INR",
      price: (product.basePricePaise / 100).toFixed(2),
      priceValidUntil: getPriceValidUntilDate(product.updatedAt),
      availability: "https://schema.org/InStock",
      url: primaryUrl,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <HeroMicrositeClient
        microsite={ms}
        product={product}
        config={config}
        pixelId={pixelId}
        mainStoreUrl={mainStoreUrl}
      />
    </>
  );
}
