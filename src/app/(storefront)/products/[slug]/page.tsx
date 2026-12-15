import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductCustomizerClient } from "@/components/storefront/ProductCustomizerClient";
import { ProductCard } from "@/components/storefront/ProductCard";
import { RelatedProductsSkeleton } from "@/components/ui/Skeletons";
import { getProductBySlug, getRelatedProducts } from "@/lib/catalog";
import { buildPageMetadata, getPriceValidUntilDate, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ text?: string }>;
}): Promise<Metadata> {
  const [{ slug }, { text = "" }] = await Promise.all([params, searchParams]);
  const [product, config] = await Promise.all([
    getProductBySlug(slug),
    getSiteConfig(),
  ]);

  if (!product) {
    return { title: "Product Not Found", robots: { index: false, follow: false } };
  }

  return buildPageMetadata({
    config,
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.shortDescription || product.description,
    path: `/products/${product.slug}`,
    ogImagePath: `/products/${product.slug}/opengraph-image`,
    ogImageAlt: `${product.name} | Custom 3D Print`,
    noindex: Boolean(text.trim()),
  });
}

async function RelatedProductsSection({
  excludeId,
  categorySlug,
  config,
}: {
  excludeId: string;
  categorySlug: string;
  config: SiteConfig;
}) {
  const related = await getRelatedProducts(excludeId, categorySlug, 4);
  if (related.length === 0) return null;

  return (
    <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-20 space-y-8 border-t border-[var(--border)]">
      <h2 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
        More from {config.brand.businessName}
      </h2>
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
        {related.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            currencySymbol={config.brand.currencySymbol}
            contact={config.contact}
            businessName={config.brand.businessName}
          />
        ))}
      </div>
    </section>
  );
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ text?: string }>;
}) {
  const [{ slug }, { text = "" }] = await Promise.all([params, searchParams]);
  const [config, product] = await Promise.all([
    getSiteConfig(),
    getProductBySlug(slug),
  ]);

  if (!product) {
    notFound();
  }

  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);
  const absProductUrl = toAbsoluteUrl(baseSiteUrl, `/products/${product.slug}`);
  const absProductImages = product.images.map((i) => toAbsoluteUrl(baseSiteUrl, i.url));
  if (absProductImages.length === 0) {
    absProductImages.push(toAbsoluteUrl(baseSiteUrl, `/products/${product.slug}/opengraph-image`));
  }
  const priceValidUntil = getPriceValidUntilDate(product.updatedAt);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description,
    sku: product.sku,
    category: product.isCultural ? config.cultural.navLabel : product.categoryName,
    image: absProductImages,
    url: absProductUrl,
    brand: {
      "@type": "Brand",
      name: config.brand.businessName,
    },
    offers: {
      "@type": "Offer",
      price: (product.basePricePaise / 100).toFixed(2),
      priceCurrency: config.brand.currencyCode || "INR",
      priceValidUntil,
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url: absProductUrl,
      seller: {
        "@type": "Organization",
        name: config.brand.businessName,
      },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "IN",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 1,
            maxValue: product.leadTimeDays || 3,
            unitCode: "DAY",
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: 2,
            maxValue: 5,
            unitCode: "DAY",
          },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "IN",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
        merchantReturnDays: 0,
      },
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${baseSiteUrl}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.isCultural ? config.cultural.navLabel || "Cultural" : "Catalog",
        item: toAbsoluteUrl(
          baseSiteUrl,
          `/${product.isCultural ? "cultural" : "products"}`
        ),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: absProductUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="w-full">
        <nav
          aria-label="Breadcrumb"
          className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-2.5 border-b border-[var(--border)] flex flex-wrap items-center gap-1.5 text-sm text-[var(--ink-muted)] bg-[var(--surface)]"
        >
          <Link href="/" className="py-1.5 px-1 inline-flex items-center hover:text-[var(--ink)]">
            Home
          </Link>
          <span>/</span>
          <Link
            href={product.isCultural ? "/cultural" : "/products"}
            className="py-1.5 px-1 inline-flex items-center hover:text-[var(--ink)]"
          >
            {product.isCultural ? "Cultural" : "Shop"}
          </Link>
          <span>/</span>
          <span className="text-[var(--ink)] font-medium truncate">
            {product.name}
          </span>
        </nav>

        <ProductCustomizerClient
          product={product}
          currencySymbol={config.brand.currencySymbol}
          initialText={text}
          contact={config.contact}
          businessName={config.brand.businessName}
        />

        <Suspense fallback={<RelatedProductsSkeleton />}>
          <RelatedProductsSection
            excludeId={product.id}
            categorySlug={product.categorySlug}
            config={config}
          />
        </Suspense>
      </div>
    </>
  );
}
