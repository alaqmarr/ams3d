import React from "react";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CatalogClient } from "@/components/storefront/CatalogClient";
import { Button } from "@/components/ui/Button";
import { IconWhatsApp } from "@/components/ui/Icons";
import { getActiveCategories, getActiveProducts } from "@/lib/catalog";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig } from "@/lib/settings";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}): Promise<Metadata> {
  const [{ category = "", q = "" }, config] = await Promise.all([
    searchParams,
    getSiteConfig(),
  ]);
  const hasFilter = Boolean(category.trim() || q.trim());
  return buildPageMetadata({
    config,
    title: "Custom 3D Print Catalog",
    description:
      "Browse customizable 3D printed nameplates, studio accessories, cultural editions, lithophane lamps, and personalized gifts.",
    path: "/products",
    ogImagePath: "/products/opengraph-image",
    noindex: hasFilter,
  });
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const [{ category = "", q = "" }, config, products, categories] = await Promise.all([
    searchParams,
    getSiteConfig(),
    getActiveProducts(),
    getActiveCategories(),
  ]);

  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);
  const catalogJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Custom 3D Print Catalog",
    url: toAbsoluteUrl(baseSiteUrl, "/products"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.slice(0, 24).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: toAbsoluteUrl(baseSiteUrl, `/products/${p.slug}`),
        name: p.name,
      })),
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseSiteUrl}/` },
      { "@type": "ListItem", position: 2, name: "Catalog", item: toAbsoluteUrl(baseSiteUrl, "/products") },
    ],
  };

  const catalogWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "choosing a product, customizing sizes or colors, or placing a custom catalog order"
    )
  );

  return (
    <StorefrontShell config={config}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <section className="w-full">
        <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 bg-[var(--surface-dark)] text-[var(--ink-on-dark)] flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10">
          <div className="hero-enter">
            <h1 className="font-display font-bold text-3xl sm:text-5xl text-white tracking-tight">
              Custom 3D print catalog
            </h1>
            <p className="mt-2.5 text-base text-[var(--ink-on-dark-muted)] max-w-2xl">
              Configure your text, filament colors, or size and buy online, or message our print desk on WhatsApp for custom changes.
            </p>
          </div>
          <a
            href={catalogWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0"
          >
            <Button variant="whatsapp" size="md">
              <IconWhatsApp size={17} />
              <span>WhatsApp Custom Enquiry</span>
            </Button>
          </a>
        </div>

        <CatalogClient
          products={products}
          categories={categories}
          currencySymbol={config.brand.currencySymbol}
          initialCategory={category}
          initialQuery={q}
          contact={config.contact}
          businessName={config.brand.businessName}
        />
      </section>
    </StorefrontShell>
  );
}
