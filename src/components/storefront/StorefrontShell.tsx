import React from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { WhatsAppFloat } from "./WhatsAppFloat";
import { MetaPixel } from "./MetaPixel";
import { PageTransition } from "@/components/ui/MotionPrimitives";
import { PromoStripBanner } from "./AnnouncementBar";
import { getPublicMetaPixelId } from "@/lib/meta";
import { getActiveBanners } from "@/lib/promotions";
import type { SiteConfig } from "@/lib/settings";

export async function StorefrontShell({
  config,
  children,
}: {
  config: SiteConfig;
  children: React.ReactNode;
}) {
  const [pixelId, topBanners, heroStripBanners] = await Promise.all([
    getPublicMetaPixelId(),
    getActiveBanners("top_bar"),
    getActiveBanners("hero_strip"),
  ]);

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <MetaPixel pixelId={pixelId} />
      <Navbar config={config} topBanners={topBanners} />
      <main id="main-content" className="flex-1">
        {heroStripBanners.length > 0 && (
          <div className="w-full px-4 sm:px-6 lg:px-10 pt-3">
            <PromoStripBanner banners={heroStripBanners} />
          </div>
        )}
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer config={config} />
      <CartDrawer
        currencySymbol={config.brand.currencySymbol}
        contact={config.contact}
        businessName={config.brand.businessName}
      />
      <WhatsAppFloat config={config} />
    </div>
  );
}
