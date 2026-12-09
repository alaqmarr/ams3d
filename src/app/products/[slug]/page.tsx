import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCustomizerClient } from "@/components/storefront/ProductCustomizerClient";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getActiveProducts, getProductBySlug } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, config] = await Promise.all([
    getProductBySlug(slug),
    getSiteConfig(),
  ]);

  if (!product) {
    return { title: "Product Not Found" };
  }

  return {
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.shortDescription,
    openGraph: {
      title: product.seoTitle || product.name,
      description: product.seoDescription || product.shortDescription,
      images: product.images[0]?.url
        ? [{ url: product.images[0].url }]
        : config.seo.ogImageUrl
        ? [{ url: config.seo.ogImageUrl }]
        : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ text?: string }>;
}) {
  const [{ slug }, { text = "" }] = await Promise.all([params, searchParams]);
  const [config, product, allProducts] = await Promise.all([
    getSiteConfig(),
    getProductBySlug(slug),
    getActiveProducts(),
  ]);

  if (!product) {
    notFound();
  }

  const related = allProducts
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description,
    sku: product.sku,
    image: product.images.map((i) => i.url),
    brand: {
      "@type": "Brand",
      name: config.brand.businessName,
    },
    offers: {
      "@type": "Offer",
      price: (product.basePricePaise / 100).toFixed(2),
      priceCurrency: config.brand.currencyCode || "INR",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url: `${config.seo.siteUrl.replace(/\/+$/, "")}/products/${product.slug}`,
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
        item: config.seo.siteUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.isCultural ? "Cultural" : "Catalog",
        item: `${config.seo.siteUrl.replace(/\/+$/, "")}/${
          product.isCultural ? "cultural" : "products"
        }`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${config.seo.siteUrl.replace(/\/+$/, "")}/products/${product.slug}`,
      },
    ],
  };

  return (
    <StorefrontShell config={config}>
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
          className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-4 border-b border-[var(--border)] flex flex-wrap items-center gap-2 text-sm text-[var(--ink-muted)] bg-[var(--surface)]"
        >
          <Link href="/" className="hover:text-[var(--ink)]">
            Home
          </Link>
          <span>/</span>
          <Link
            href={product.isCultural ? "/cultural" : "/products"}
            className="hover:text-[var(--ink)]"
          >
            {product.isCultural ? "Cultural" : "Catalog"}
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

        {related.length > 0 && (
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
        )}
      </div>
    </StorefrontShell>
  );
}
