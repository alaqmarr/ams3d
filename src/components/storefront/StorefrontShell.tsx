import React, { Suspense } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { WhatsAppFloat } from "./WhatsAppFloat";
import { MetaPixel } from "./MetaPixel";
import { PageTransition } from "@/components/ui/MotionPrimitives";
import { PromoStripBanner } from "./AnnouncementBar";
import { InstagramShowcase } from "./InstagramShowcase";
import type { SearchProduct } from "./SearchOverlay";
import { getActiveProducts, getActiveShippingMethods } from "@/lib/catalog";
import {
  getPublicInstagramShowcase,
  getPublicMetaPixelId,
} from "@/lib/meta";
import { getActiveBanners } from "@/lib/promotions";
import type { SiteConfig } from "@/lib/settings";

async function InstagramShowcaseSection({ config }: { config: SiteConfig }) {
  const igShowcase = await getPublicInstagramShowcase(12);
  return (
    <InstagramShowcase
      posts={igShowcase.posts}
      isFallback={igShowcase.isFallback}
      handles={config.contact.instagramHandles || []}
      contact={config.contact}
      businessName={config.brand.businessName}
      currencySymbol={config.brand.currencySymbol}
    />
  );
}

export async function StorefrontShell({
  config,
  children,
}: {
  config: SiteConfig;
  children: React.ReactNode;
}) {
  const [pixelId, topBanners, heroStripBanners, shippingMethods, allProducts] =
    await Promise.all([
      getPublicMetaPixelId(),
      getActiveBanners("top_bar"),
      getActiveBanners("hero_strip"),
      getActiveShippingMethods(),
      getActiveProducts(),
    ]);

  const searchProducts: SearchProduct[] = allProducts.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    shortDescription: p.shortDescription,
    categoryName: p.categoryName,
    culturalTradition: p.culturalTradition,
    basePricePaise: p.basePricePaise,
    compareAtPricePaise: p.compareAtPricePaise,
    images: p.images[0] ? [{ url: p.images[0].url, alt: p.images[0].alt }] : [],
  }));

  const freeThresholds = shippingMethods
    .filter(
      (m) =>
        !m.isPickup &&
        m.ratePaise > 0 &&
        m.freeAbovePaise !== null &&
        m.freeAbovePaise > 0
    )
    .map((m) => Number(m.freeAbovePaise));
  const freeShippingAbovePaise =
    freeThresholds.length > 0 ? Math.min(...freeThresholds) : 0;

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <MetaPixel pixelId={pixelId} />
      <Navbar
        config={config}
        topBanners={topBanners}
        searchProducts={searchProducts}
      />
      <main id="main-content" className="flex-1">
        {heroStripBanners.length > 0 && (
          <div className="w-full px-4 sm:px-6 lg:px-10 pt-3">
            <PromoStripBanner banners={heroStripBanners} />
          </div>
        )}
        <PageTransition>{children}</PageTransition>
      </main>
      <Suspense fallback={null}>
        <InstagramShowcaseSection config={config} />
      </Suspense>
      <Footer config={config} />
      <CartDrawer
        currencySymbol={config.brand.currencySymbol}
        contact={config.contact}
        businessName={config.brand.businessName}
        freeShippingAbovePaise={freeShippingAbovePaise}
      />
      <WhatsAppFloat config={config} />
    </div>
  );
}
