import React from "react";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CustomOrderClient } from "@/components/storefront/CustomOrderClient";
import { getActiveColors } from "@/lib/catalog";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return buildPageMetadata({
    config,
    title: "Request a Custom 3D Print",
    description:
      "Upload STL, 3MF, logo artwork, or submit a custom batch 3D printing quote request.",
    path: "/custom-order",
    ogImagePath: "/custom-order/opengraph-image",
  });
}

export default async function CustomOrderPage() {
  const [config, colors] = await Promise.all([
    getSiteConfig(),
    getActiveColors(),
  ]);

  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseSiteUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Custom Request",
        item: toAbsoluteUrl(baseSiteUrl, "/custom-order"),
      },
    ],
  };

  return (
    <StorefrontShell config={config}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="mb-8 hero-enter">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Request a custom 3D print
          </h1>
          <p className="mt-2.5 text-base text-[var(--ink-muted)] max-w-[65ch]">
            Need a custom logo embossed, a prototype bracket, or 50 personalized nameplates for your team? Share your specs below.
          </p>
        </div>

        <CustomOrderClient
          colors={colors}
          contact={config.contact}
          businessName={config.brand.businessName}
        />
      </section>
    </StorefrontShell>
  );
}
