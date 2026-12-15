import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomOrderClient } from "@/components/storefront/CustomOrderClient";
import { FormCardSkeleton } from "@/components/ui/Skeletons";
import { getActiveColors } from "@/lib/catalog";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return buildPageMetadata({
    config,
    title: "Request a Custom 3D Print",
    description:
      "Send a 3D file, logo artwork, or custom idea for a quote on personalized 3D prints.",
    path: "/custom-order",
    ogImagePath: "/custom-order/opengraph-image",
  });
}

async function CustomOrderFormSection({ config }: { config: SiteConfig }) {
  const colors = await getActiveColors();
  return (
    <CustomOrderClient
      colors={colors}
      contact={config.contact}
      businessName={config.brand.businessName}
    />
  );
}

export default async function CustomOrderPage() {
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
        name: "Custom Request",
        item: toAbsoluteUrl(baseSiteUrl, "/custom-order"),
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
            Request a custom 3D print
          </h1>
          <p className="mt-2.5 text-base text-[var(--ink-muted)] max-w-[65ch]">
            Have a 3D file, custom logo plaque, or a small batch of personalized gifts in mind? Share the details below.
          </p>
        </div>

        <Suspense fallback={<FormCardSkeleton />}>
          <CustomOrderFormSection config={config} />
        </Suspense>
      </section>
    </>
  );
}
