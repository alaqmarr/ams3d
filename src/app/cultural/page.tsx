import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CulturalCatalogClient } from "@/components/storefront/CulturalCatalogClient";
import { Button } from "@/components/ui/Button";
import { IconArrowRight, IconWhatsApp } from "@/components/ui/Icons";
import { getActiveProducts } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cultural 3D Prints & Heritage Editions",
  description:
    "Explore custom 3D printed mandir murtis, lotus shadow diya lanterns, heritage entrance nameplates, and architectural temple models.",
};

export default async function CulturalPage() {
  const [config, culturalProducts] = await Promise.all([
    getSiteConfig(),
    getActiveProducts({ culturalOnly: true }),
  ]);

  const culturalWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "Cultural 3D editions, custom family entrance plaques, or bulk mandir/festive gifting"
    )
  );

  return (
    <StorefrontShell config={config}>
      {/* Full-Bleed Atmospheric Cultural Gallery Hero */}
      <section className="relative w-full min-h-[58svh] flex flex-col justify-between overflow-hidden bg-[#12100E] border-b border-white/15">
        <img
          src="/showcase/cultural-diya-lamp.jpg"
          alt="Lotus Mandala Festive Diya Lantern casting warm geometric light"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="hero-scrim absolute inset-0 pointer-events-none" />

        <div className="relative z-10 w-full flex-1 px-4 sm:px-6 lg:px-10 py-14 lg:py-20 flex flex-col justify-center">
          <div className="max-w-3xl flex flex-col gap-5 hero-enter">
            <h1 className="font-editorial text-5xl sm:text-6xl xl:text-[5rem] text-white leading-[1.01]">
              Cultural &amp; heritage 3D editions
            </h1>
            <p className="text-base sm:text-xl text-white/80 max-w-[50ch] leading-relaxed">
              Sacred mandir sculptures, geometric lotus diya shadow lanterns, bespoke family entrance plaques, and classical architectural miniatures—extruded in warm sandstone, walnut wood-fill, and silk champagne gold.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a href="#cultural-grid">
                <Button variant="accent" size="lg">
                  <span>View all {culturalProducts.length} editions</span>
                  <IconArrowRight size={16} />
                </Button>
              </a>
              <a href={culturalWaUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="whatsapp" size="lg">
                  <IconWhatsApp size={18} />
                  <span>Enquire Custom Festive / Name Order</span>
                </Button>
              </a>
              <Link
                href="/custom-order"
                className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 px-2 py-2"
              >
                Submit web quote form
              </Link>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full border-t border-white/15 bg-black/75 backdrop-blur-md px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-on-dark-muted)]">
          <span>
            0.12 mm high-detail extrusion · Alabaster matte sandstone, walnut composite &amp; silk gold
          </span>
          <span className="font-mono text-white">
            Custom family inscriptions &amp; festive batch pricing via WhatsApp
          </span>
        </div>
      </section>

      {/* Interactive Full-Width Cultural Grid */}
      <CulturalCatalogClient
        products={culturalProducts}
        currencySymbol={config.brand.currencySymbol}
        contact={config.contact}
        businessName={config.brand.businessName}
      />
    </StorefrontShell>
  );
}
