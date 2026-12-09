import React from "react";
import { MetaHubClient } from "@/components/admin/MetaHubClient";
import { getActiveProducts } from "@/lib/catalog";
import { getMaskedMetaStatus, listMetaPostsAndCampaigns } from "@/lib/meta";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AdminMetaPage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string }>;
}) {
  const [{ productId = "" }, status, lists, products, siteConfig] =
    await Promise.all([
      searchParams,
      getMaskedMetaStatus(),
      listMetaPostsAndCampaigns(),
      getActiveProducts(),
      getSiteConfig(),
    ]);

  const baseUrl = (siteConfig.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );

  return (
    <MetaHubClient
      initialStatus={status}
      initialPosts={lists.posts}
      initialCampaigns={lists.campaigns}
      initialProducts={products}
      instagramHandles={siteConfig.contact.instagramHandles || []}
      siteUrl={siteConfig.seo.siteUrl || "https://ams4printing.com"}
      businessName={siteConfig.brand.businessName}
      studioCity={siteConfig.contact.city || "India"}
      currencySymbol={siteConfig.brand.currencySymbol}
      initialFeedUrl={`${baseUrl}/api/feeds/meta-catalog.csv`}
      initialProductId={productId}
    />
  );
}
