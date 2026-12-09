import React from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { WhatsAppFloat } from "./WhatsAppFloat";
import { MetaPixel } from "./MetaPixel";
import { PageTransition } from "@/components/ui/MotionPrimitives";
import { getPublicMetaPixelId } from "@/lib/meta";
import type { SiteConfig } from "@/lib/settings";

export async function StorefrontShell({
  config,
  children,
}: {
  config: SiteConfig;
  children: React.ReactNode;
}) {
  const pixelId = await getPublicMetaPixelId();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <MetaPixel pixelId={pixelId} />
      <Navbar config={config} />
      <main id="main-content" className="flex-1">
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
