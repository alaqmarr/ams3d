import React, { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CulturalCatalogClient } from "@/components/storefront/CulturalCatalogClient";
import { Button } from "@/components/ui/Button";
import { IconArrowRight, IconWhatsApp } from "@/components/ui/Icons";
import { CatalogGridSkeleton } from "@/components/ui/Skeletons";
import { getActiveProducts } from "@/lib/catalog";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return buildPageMetadata({
    config,
    title: config.cultural.heroTitle || "Cultural & Faith-Inspired 3D Prints",
    description:
      config.cultural.heroSubtitle ||
      "Custom calligraphy frames, sacred symbols, festive lanterns, and family plaques across all religious and cultural traditions.",
    path: "/cultural",
    ogImagePath: "/cultural/opengraph-image",
    noindex: !config.cultural.enabled,
  });
}

async function CulturalGridSection({ config }: { config: SiteConfig }) {
  const culturalProducts = await getActiveProducts({ culturalOnly: true });
  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);

  const culturalJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: config.cultural.heroTitle || "Cultural & Faith-Inspired 3D Prints",
    description: config.cultural.heroSubtitle,
    url: toAbsoluteUrl(baseSiteUrl, "/cultural"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: culturalProducts.length,
      itemListElement: culturalProducts.slice(0, 24).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: toAbsoluteUrl(baseSiteUrl, `/products/${p.slug}`),
        name: p.name,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(culturalJsonLd) }}
      />
      <CulturalCatalogClient
        products={culturalProducts}
        currencySymbol={config.brand.currencySymbol}
        contact={config.contact}
        businessName={config.brand.businessName}
        culturalConfig={config.cultural}
      />
    </>
  );
}

export default async function CulturalPage() {
  const config = await getSiteConfig();

  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseSiteUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: config.cultural.navLabel || "Cultural",
        item: toAbsoluteUrl(baseSiteUrl, "/cultural"),
      },
    ],
  };

  const culturalWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      config.cultural.whatsappPrompt ||
        "custom cultural or faith items, calligraphy frames, family nameplates, or festive bulk gifts"
    )
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {/* Full-Bleed Atmospheric Cultural Gallery Hero */}
      <section className="relative w-full min-h-[58svh] flex flex-col justify-between overflow-hidden bg-[#12100E] border-b border-white/15">
        <img
          src={config.cultural.heroImageUrl || "/showcase/cultural-plaque.jpg"}
          alt={config.cultural.heroTitle || "Cultural & faith-inspired 3D prints"}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="hero-scrim absolute inset-0 pointer-events-none" />

        <div className="relative z-10 w-full flex-1 px-4 sm:px-6 lg:px-10 py-14 lg:py-20 flex flex-col justify-center">
          <div className="max-w-3xl flex flex-col gap-5 hero-enter">
            {config.cultural.eyebrow && (
              <span className="font-script text-2xl sm:text-3xl text-[#F7A36A] drop-shadow-sm">
                {config.cultural.eyebrow}
              </span>
            )}
            <h1 className="font-editorial text-5xl sm:text-6xl xl:text-[5rem] text-white leading-[1.01]">
              {config.cultural.heroTitle}
            </h1>
            <p className="text-base sm:text-xl text-white/80 max-w-[54ch] leading-relaxed">
              {config.cultural.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a href="#cultural-grid">
                <Button variant="accent" size="lg">
                  <span>Explore collection</span>
                  <IconArrowRight size={16} />
                </Button>
              </a>
              <a href={culturalWaUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="whatsapp" size="lg">
                  <IconWhatsApp size={18} />
                  <span>Ask for a Custom Piece on WhatsApp</span>
                </Button>
              </a>
              <Link
                href="/custom-order"
                className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 px-2 py-2"
              >
                Send quote request
              </Link>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full border-t border-white/15 bg-black/75 backdrop-blur-md px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-on-dark-muted)]">
          <span>{config.cultural.heroStripLeft}</span>
          <span className="font-mono text-white">{config.cultural.heroStripRight}</span>
        </div>
      </section>

      {/* Interactive Full-Width Cultural Grid */}
      <Suspense fallback={<CatalogGridSkeleton count={6} columns={3} />}>
        <CulturalGridSection config={config} />
      </Suspense>
    </>
  );
}
