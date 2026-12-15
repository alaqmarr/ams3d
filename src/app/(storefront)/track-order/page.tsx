import React, { Suspense } from "react";
import type { Metadata } from "next";
import { TrackOrderClient } from "@/components/storefront/TrackOrderClient";
import { FormCardSkeleton } from "@/components/ui/Skeletons";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}): Promise<Metadata> {
  const [{ order = "" }, config] = await Promise.all([
    searchParams,
    getSiteConfig(),
  ]);
  return buildPageMetadata({
    config,
    title: "Track Custom Order",
    description:
      "Check live 3D printing, quality inspection, and courier dispatch status for your order.",
    path: "/track-order",
    ogImagePath: "/track-order/opengraph-image",
    noindex: Boolean(order.trim()),
  });
}

async function TrackOrderSection({
  searchParams,
  currencySymbol,
}: {
  searchParams: Promise<{ order?: string }>;
  currencySymbol: string;
}) {
  const { order = "" } = await searchParams;
  return (
    <TrackOrderClient
      key={order}
      initialOrderNumber={order}
      currencySymbol={currencySymbol}
    />
  );
}

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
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
        name: "Track Order",
        item: toAbsoluteUrl(baseSiteUrl, "/track-order"),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="mb-8 hero-enter">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Track your order
          </h1>
          <p className="mt-2 text-base text-[var(--ink-muted)]">
            See where your order is, from design check and printing to delivery.
          </p>
        </div>

        <Suspense fallback={<FormCardSkeleton />}>
          <TrackOrderSection
            searchParams={searchParams}
            currencySymbol={config.brand.currencySymbol}
          />
        </Suspense>
      </section>
    </>
  );
}
