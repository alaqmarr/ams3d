"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Accordion } from "@/components/ui/Accordion";
import { Reveal, StaggerItem } from "@/components/ui/MotionPrimitives";
import { ProductCustomizerClient } from "@/components/storefront/ProductCustomizerClient";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { WhatsAppFloat } from "@/components/storefront/WhatsAppFloat";
import { MetaPixel } from "@/components/storefront/MetaPixel";
import {
  IconArrowRight,
  IconCart,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconSpark,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { useCart } from "@/lib/cart-context";
import { formatMoney } from "@/lib/format";
import { setActiveMicrositeContext } from "@/lib/analytics-client";
import { buildProductEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedProduct } from "@/lib/catalog";
import type { HydratedMicrosite } from "@/lib/microsites";
import type { SiteConfig } from "@/lib/settings";

function formatCountdown(endsAtIso: string, nowMs: number): string {
  const diff = new Date(endsAtIso).getTime() - nowMs;
  if (diff <= 0) return "";
  const totalMins = Math.floor(diff / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hrs = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hrs}h left`;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  const secs = Math.floor((diff % 60000) / 1000);
  return `${mins}m ${secs}s left`;
}

export function HeroMicrositeClient({
  microsite,
  product,
  config,
  pixelId,
  mainStoreUrl,
}: {
  microsite: HydratedMicrosite;
  product: HydratedProduct;
  config: SiteConfig;
  pixelId: string;
  mainStoreUrl: string;
}) {
  const { totalCount, openCart } = useCart();
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setActiveMicrositeContext(microsite.id, microsite.promoCouponCode);
  }, [microsite.id, microsite.promoCouponCode]);

  useEffect(() => {
    if (!microsite.promoEndsAt) return;
    const t0 = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(id);
    };
  }, [microsite.promoEndsAt]);

  const currency = config.brand.currencySymbol || "₹";
  const heroImage =
    microsite.heroImageUrl ||
    product.images[0]?.url ||
    "/showcase/desk-nameplate.jpg";
  const headline = microsite.heroHeadline || microsite.title || product.name;
  const subheadline =
    microsite.heroSubheadline ||
    product.shortDescription ||
    product.description;

  const countdown =
    microsite.promoEndsAt && nowMs > 0
      ? formatCountdown(microsite.promoEndsAt, nowMs)
      : "";

  const waUrl = buildWhatsAppUrl(
    config.contact,
    buildProductEnquiryMessage({
      businessName: config.brand.businessName,
      productName: product.name,
      sku: product.sku,
      totalFormatted: formatMoney(product.basePricePaise, currency),
      note:
        microsite.whatsappPrefill ||
        `Sent from ${microsite.subdomain} hero product page`,
    })
  );

  const themeVars = {
    "--accent": microsite.themeAccent || config.theme.accent,
    "--accent-hover": microsite.themeAccent || config.theme.accentHover,
    "--bg": microsite.themeBg || config.theme.bg,
    "--surface-dark": microsite.themeSurfaceDark || config.theme.surfaceDark,
  } as React.CSSProperties;

  const copyCoupon = () => {
    if (!microsite.promoCouponCode) return;
    navigator.clipboard?.writeText(microsite.promoCouponCode).catch(() => {});
    sileo.success({
      title: `Code ${microsite.promoCouponCode} copied`,
      description: "It will also be applied automatically at checkout.",
    });
  };

  return (
    <div
      style={themeVars}
      className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)]"
    >
      <MetaPixel pixelId={pixelId} />

      {/* Dedicated Hero Product Promo Bar */}
      {(microsite.promoBannerText || microsite.promoCouponCode) && (
        <div
          className="w-full px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-white border-b border-white/10"
          style={{ backgroundColor: microsite.themeSurfaceDark || "#141413" }}
        >
          {microsite.promoBadge && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wide text-white"
              style={{ backgroundColor: microsite.themeAccent || "#EA5B0C" }}
            >
              {microsite.promoBadge}
            </span>
          )}
          <span>{microsite.promoBannerText}</span>
          {countdown && (
            <span className="font-mono text-[#F7A36A] tabular-nums">
              {countdown}
            </span>
          )}
          {microsite.promoCouponCode && (
            <button
              type="button"
              onClick={copyCoupon}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-mono text-[11px] text-white cursor-pointer transition-colors"
            >
              <IconCopy size={12} />
              <span>Use {microsite.promoCouponCode}</span>
            </button>
          )}
        </div>
      )}

      {/* Focused Subdomain Navigation */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md">
        <div className="w-full px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="#top"
              className="inline-flex items-center min-h-[44px] shrink-0"
            >
              <BrandLogo
                businessName={config.brand.businessName}
                logoUrl={config.brand.logoUrl}
                logoDarkUrl={config.brand.logoDarkUrl}
              />
            </a>
            <span className="hidden sm:inline-block h-5 w-px bg-[var(--border)]" />
            <span className="hidden sm:inline-block text-sm font-medium text-[var(--ink-muted)] truncate">
              {microsite.title || product.name}
            </span>
          </div>

          <nav
            aria-label="Hero product sections"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[var(--ink-muted)]"
          >
            <a href="#customize" className="hover:text-[var(--ink)]">
              Customize
            </a>
            {microsite.highlights.length > 0 && (
              <a href="#highlights" className="hover:text-[var(--ink)]">
                Highlights
              </a>
            )}
            {microsite.testimonials.length > 0 && (
              <a href="#reviews" className="hover:text-[var(--ink)]">
                Reviews
              </a>
            )}
            {microsite.faqs.length > 0 && (
              <a href="#faq" className="hover:text-[var(--ink)]">
                FAQ
              </a>
            )}
            {microsite.showMainStoreLink && (
              <a
                href={mainStoreUrl}
                className="inline-flex items-center gap-1 text-[var(--ink)] hover:text-[var(--accent)]"
              >
                <span>Main Store</span>
                <IconExternalLink size={13} />
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex btn-press min-h-[40px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-sm font-medium items-center gap-2"
            >
              <IconWhatsApp size={16} />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open cart (${totalCount} items)`}
              className="btn-press relative min-h-[40px] min-w-[44px] px-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center justify-center gap-2 hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <IconCart size={17} />
              <span className="text-sm font-mono font-semibold tabular-nums">
                {totalCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. Full-Width Flagship Hero */}
        <section className="relative w-full min-h-[72svh] flex flex-col justify-between overflow-hidden bg-[var(--surface-dark)] text-[var(--ink-on-dark)] border-b border-white/10">
          <div className="w-full px-5 sm:px-8 lg:px-14 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center flex-1">
            <div className="lg:col-span-6 flex flex-col gap-5 min-w-0 hero-enter">
              {microsite.eyebrow && (
                <span
                  className="font-script text-2xl sm:text-3xl"
                  style={{ color: "#F7A36A" }}
                >
                  {microsite.eyebrow}
                </span>
              )}
              <h1 className="font-display font-bold text-4xl sm:text-5xl xl:text-6xl text-white tracking-[-0.025em] leading-[1.03]">
                {headline}
              </h1>
              <p className="text-base sm:text-lg text-white/80 max-w-[48ch] leading-relaxed">
                {subheadline}
              </p>

              <div className="flex flex-wrap items-baseline gap-3 pt-1">
                <span className="font-display font-bold text-3xl sm:text-4xl text-white tabular-nums">
                  {formatMoney(product.basePricePaise, currency)}
                </span>
                {product.compareAtPricePaise &&
                  product.compareAtPricePaise > product.basePricePaise && (
                    <span className="text-base text-white/50 line-through tabular-nums">
                      {formatMoney(product.compareAtPricePaise, currency)}
                    </span>
                  )}
                <span className="text-xs font-mono text-white/70">
                  Ships in {product.leadTimeDays} to {product.leadTimeDays + 2} days
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a href="#customize">
                  <Button variant="accent" size="lg">
                    <span>Customize &amp; Order</span>
                    <IconArrowRight size={17} />
                  </Button>
                </a>
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="whatsapp" size="lg">
                    <IconWhatsApp size={18} />
                    <span>Order on WhatsApp</span>
                  </Button>
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <div className="relative aspect-[4/3] rounded-[var(--radius-lg)] overflow-hidden border border-white/15 bg-black/30 shadow-[var(--shadow-lg)]">
                <img
                  src={heroImage}
                  alt={headline}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="w-full border-t border-white/10 bg-black/45 px-5 sm:px-8 lg:px-14 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-white/75">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
              <span>SKU: {product.sku}</span>
              <span>Smooth 0.12 mm finish</span>
              <span>Made to order in {config.contact.city || "India"}</span>
            </div>
            {microsite.showMainStoreLink && (
              <a
                href={mainStoreUrl}
                className="text-white/85 hover:text-white underline underline-offset-4"
              >
                Visit {config.brand.businessName}
              </a>
            )}
          </div>
        </section>

        {/* 2. Interactive Product Customizer + Direct Buy Now */}
        <section
          id="customize"
          className="w-full py-10 lg:py-14 border-b border-[var(--border)] bg-[var(--bg)]"
        >
          <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 mb-4">
            <span className="font-script text-2xl text-[var(--accent)] block">
              Build yours below
            </span>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
              Customize &amp; order {product.name}
            </h2>
          </div>

          <ProductCustomizerClient
            product={product}
            currencySymbol={currency}
            contact={config.contact}
            businessName={config.brand.businessName}
            micrositeId={microsite.id}
            promoCouponCode={microsite.promoCouponCode}
            whatsappPrefill={microsite.whatsappPrefill}
          />
        </section>

        {/* 3. Product Story & Key Highlights */}
        {(microsite.storyHeading ||
          microsite.storyBody ||
          microsite.highlights.length > 0) && (
          <section
            id="highlights"
            className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-20 space-y-10"
          >
            {(microsite.storyHeading || microsite.storyBody) && (
              <Reveal>
                <div className="max-w-3xl space-y-3">
                  {microsite.storyHeading && (
                    <h2 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
                      {microsite.storyHeading}
                    </h2>
                  )}
                  {microsite.storyBody && (
                    <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed whitespace-pre-line">
                      {microsite.storyBody}
                    </p>
                  )}
                </div>
              </Reveal>
            )}

            {microsite.highlights.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {microsite.highlights.map((hl, idx) => (
                  <StaggerItem key={idx} index={idx}>
                    <div className="h-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between gap-3 shadow-[var(--shadow-sm)] card-hover">
                      <div className="flex items-center justify-between gap-2">
                        <IconSpark size={18} className="text-[var(--accent)]" />
                        {hl.metric && (
                          <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                            {hl.metric}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-semibold text-xl text-[var(--ink)]">
                        {hl.title}
                      </h3>
                      <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                        {hl.description}
                      </p>
                    </div>
                  </StaggerItem>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 4. Customer Reviews */}
        {microsite.testimonials.length > 0 && (
          <section
            id="reviews"
            className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16 border-t border-[var(--border)] bg-[var(--surface-subtle)]/40"
          >
            <Reveal>
              <div className="mb-8">
                <span className="font-script text-2xl text-[var(--accent)] block">
                  Customer feedback
                </span>
                <h2 className="font-display font-bold text-3xl text-[var(--ink)]">
                  What customers say
                </h2>
              </div>
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {microsite.testimonials.map((tm, idx) => (
                <StaggerItem key={idx} index={idx}>
                  <div className="h-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between gap-4 shadow-[var(--shadow-sm)]">
                    <div className="space-y-2">
                      <div className="text-sm text-[var(--accent)] font-mono">
                        {"★".repeat(Math.min(5, Math.max(1, tm.rating || 5)))}
                      </div>
                      <p className="text-sm sm:text-base text-[var(--ink)] leading-relaxed">
                        &ldquo;{tm.quote}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--ink)]">
                        {tm.author}
                      </span>
                      {tm.role && (
                        <span className="text-[var(--ink-muted)]">{tm.role}</span>
                      )}
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </div>
          </section>
        )}

        {/* 5. FAQs */}
        {microsite.faqs.length > 0 && (
          <section
            id="faq"
            className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-[var(--border)]"
          >
            <div className="lg:col-span-4">
              <h2 className="font-display font-bold text-3xl text-[var(--ink)]">
                Common questions
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                Helpful answers before you place your order.
              </p>
            </div>
            <div className="lg:col-span-8">
              <Accordion items={microsite.faqs} />
            </div>
          </section>
        )}
      </main>

      {/* Focused Footer */}
      <footer className="w-full border-t border-white/10 bg-[var(--surface-dark)] text-[var(--ink-on-dark)] px-5 sm:px-8 lg:px-14 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <IconCheck size={14} className="text-[var(--accent)]" />
          <span>
            {config.brand.businessName} · Direct product store
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-[var(--ink-on-dark-muted)]">
          <Link href="/track-order" className="hover:text-white">
            Track Order
          </Link>
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
            WhatsApp Support
          </a>
          {microsite.showMainStoreLink && (
            <a href={mainStoreUrl} className="hover:text-white">
              Main Catalog
            </a>
          )}
          <span>Development partner: {config.brand.developedBy || "RapidShift Labs"}</span>
        </div>
      </footer>

      <CartDrawer
        currencySymbol={currency}
        contact={config.contact}
        businessName={config.brand.businessName}
      />
      <WhatsAppFloat config={config} />
    </div>
  );
}
