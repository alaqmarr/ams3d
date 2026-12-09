import React from "react";
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { HeroShowcase } from "@/components/storefront/HeroShowcase";
import { FilamentAtelierWall } from "@/components/storefront/FilamentAtelierWall";
import { ProductCard } from "@/components/storefront/ProductCard";
import { Accordion } from "@/components/ui/Accordion";
import { Button } from "@/components/ui/Button";
import { PincodeChecker } from "@/components/ui/PincodeChecker";
import { Reveal, StaggerItem } from "@/components/ui/MotionPrimitives";
import { IconArrowRight, IconWhatsApp } from "@/components/ui/Icons";
import {
  getActiveCategories,
  getActiveColors,
  getActiveProducts,
} from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { getSiteConfig } from "@/lib/settings";
import {
  buildGeneralEnquiryMessage,
  buildProductEnquiryMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    config,
    featuredProducts,
    allProducts,
    culturalProducts,
    categories,
    colors,
  ] = await Promise.all([
    getSiteConfig(),
    getActiveProducts({ featuredOnly: true }),
    getActiveProducts(),
    getActiveProducts({ culturalOnly: true }),
    getActiveCategories(),
    getActiveColors(),
  ]);

  const orderedPool = [
    ...featuredProducts,
    ...allProducts.filter((p) => !featuredProducts.some((f) => f.id === p.id)),
  ];

  const spotlightProduct =
    orderedPool.find((p) => !p.isCultural && p.images.length > 0) ||
    orderedPool[0];

  // Exclude spotlightProduct so it doesn't repeat directly beneath itself, and fill balanced 8-card grid
  const galleryCandidates = orderedPool.filter(
    (p) => p.id !== spotlightProduct?.id
  );
  const showcaseProducts = (
    galleryCandidates.length >= 8 ? galleryCandidates : orderedPool
  ).slice(0, 8);

  const heroTargetSlug =
    orderedPool.find((p) => p.previewPreset === "nameplate")?.slug ||
    orderedPool[0]?.slug;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: config.homepage.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  const sameAs = [
    ...(config.contact.instagramHandles || []).map(
      (h) => `https://instagram.com/${h.replace(/^@/, "")}`
    ),
    ...(config.contact.youtubeUrl ? [config.contact.youtubeUrl] : []),
  ];

  const baseSiteUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );
  const logoFullUrl = config.brand.logoUrl
    ? config.brand.logoUrl.startsWith("http")
      ? config.brand.logoUrl
      : `${baseSiteUrl}${config.brand.logoUrl}`
    : `${baseSiteUrl}/brand/ams3d-logo-light.jpg`;

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: config.brand.businessName,
    url: config.seo.siteUrl,
    logo: {
      "@type": "ImageObject",
      url: logoFullUrl,
    },
    email: config.contact.email,
    telephone: config.contact.phone,
    ...(sameAs.length > 0 ? { sameAs } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: config.contact.addressLine,
      addressLocality: config.contact.city,
      addressRegion: config.contact.state,
      postalCode: config.contact.pincode,
      addressCountry: config.contact.country,
    },
  };

  const culturalWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "Cultural 3D editions, custom family entrance plaques, or festive Diwali gift batches"
    )
  );

  const bespokeWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "printing an STL/3MF file, custom corporate gift run, or personalized logo desk item"
    )
  );

  return (
    <StorefrontShell config={config}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* 1. Full-Bleed Cinematic Studio Hero (100% Display Width) */}
      <HeroShowcase
        config={config}
        colors={colors}
        targetProductSlug={heroTargetSlug}
      />

      {/* 2. Separated Studio Spotlight + Studio Lines Index */}
      {(spotlightProduct || categories.length > 0) && (
        <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-20">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {spotlightProduct && (
              <Reveal className="lg:col-span-7 min-w-0 flex">
                <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow-sm)] grid grid-cols-1 md:grid-cols-12 min-w-0">
                <Link
                  href={`/products/${spotlightProduct.slug}`}
                  className="md:col-span-7 relative aspect-[4/3] md:aspect-auto md:min-h-[400px] overflow-hidden bg-[var(--surface-subtle)] block"
                >
                  {spotlightProduct.images[0]?.url ? (
                    <img
                      src={spotlightProduct.images[0].url}
                      alt={spotlightProduct.name}
                      className="img-zoom w-full h-full object-cover"
                    />
                  ) : null}
                </Link>

                <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6 border-t md:border-t-0 md:border-l border-[var(--border)] bg-[var(--surface)] min-w-0">
                  <div>
                    <span className="font-mono text-xs text-[var(--accent)]">
                      Featured · {spotlightProduct.sku}
                    </span>
                    <h2 className="mt-2.5 font-display font-bold text-2xl sm:text-3xl text-[var(--ink)] leading-tight">
                      {spotlightProduct.name}
                    </h2>
                    <p className="mt-3 text-sm text-[var(--ink-muted)] leading-relaxed">
                      {spotlightProduct.shortDescription}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-4">
                      <span className="text-xs text-[var(--ink-muted)]">
                        Made to order
                      </span>
                      <span className="font-display font-bold text-2xl text-[var(--ink)] tabular-nums">
                        {formatMoney(
                          spotlightProduct.basePricePaise,
                          config.brand.currencySymbol
                        )}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <Link
                        href={`/products/${spotlightProduct.slug}`}
                        className="w-full"
                      >
                        <Button variant="primary" fullWidth size="md">
                          <span>Personalize &amp; Buy</span>
                          <IconArrowRight size={15} />
                        </Button>
                      </Link>
                      <a
                        href={buildWhatsAppUrl(
                          config.contact,
                          buildProductEnquiryMessage({
                            businessName: config.brand.businessName,
                            productName: spotlightProduct.name,
                            sku: spotlightProduct.sku,
                            totalFormatted: formatMoney(
                              spotlightProduct.basePricePaise,
                              config.brand.currencySymbol
                            ),
                          })
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full"
                      >
                        <Button variant="whatsapp-outline" fullWidth size="md">
                          <IconWhatsApp size={16} />
                          <span>Enquire Custom on WhatsApp</span>
                        </Button>
                      </a>
                    </div>
                  </div>
                </div>
                </div>
              </Reveal>
            )}

            {categories.length > 0 && (
              <Reveal delay={0.07} className="lg:col-span-5 min-w-0 flex">
                <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow-sm)] flex flex-col divide-y divide-[var(--border)] min-w-0">
                <div className="px-6 py-5 bg-[var(--bg)] flex items-center justify-between gap-2">
                  <span className="font-display font-semibold text-base text-[var(--ink)]">
                    Explore by studio line
                  </span>
                  <span className="font-mono text-xs text-[var(--ink-muted)]">
                    {categories.length} departments
                  </span>
                </div>
                {categories.slice(0, 5).map((cat, idx) => (
                  <Link
                    key={cat.id}
                    href={
                      cat.slug === "cultural"
                        ? "/cultural"
                        : `/products?category=${encodeURIComponent(cat.slug)}`
                    }
                    className="flex-1 px-6 py-4 flex items-center justify-between gap-4 hover:bg-[var(--surface-dark)] hover:text-white transition-colors duration-150 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-[var(--accent)]">
                          0{idx + 1}
                        </span>
                        <span className="font-display font-semibold text-lg">
                          {cat.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)] group-hover:text-white/75 line-clamp-1 pl-7">
                        {cat.description}
                      </p>
                    </div>
                    <IconArrowRight
                      size={16}
                      className="arrow-nudge shrink-0 text-[var(--ink-muted)] group-hover:text-[var(--accent)]"
                    />
                  </Link>
                ))}
                </div>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* 3. Spacious 4-Column Featured Gallery Grid */}
      <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-16">
        <Reveal>
          <div className="w-full mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
                {config.homepage.featuredHeading}
              </h2>
              <p className="mt-2.5 text-base text-[var(--ink-muted)]">
                {config.homepage.featuredSubheading}
              </p>
            </div>
            <Link
              href="/products"
              className="group text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] inline-flex items-center gap-1.5"
            >
              <span>Open full catalog ({allProducts.length})</span>
              <IconArrowRight size={15} className="arrow-nudge" />
            </Link>
          </div>
        </Reveal>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
          {showcaseProducts.map((product, idx) => (
            <StaggerItem key={product.id} index={idx}>
              <ProductCard
                product={product}
                currencySymbol={config.brand.currencySymbol}
                contact={config.contact}
                businessName={config.brand.businessName}
              />
            </StaggerItem>
          ))}
        </div>
      </section>

      {/* 4. Framed Cultural Editions Showcase Pavilion */}
      <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16">
        <Reveal>
          <div className="w-full rounded-[var(--radius-lg)] bg-[#141210] text-white p-7 sm:p-10 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center shadow-[var(--shadow-md)]">
          <div className="lg:col-span-5 flex flex-col justify-between gap-7 min-w-0">
            <div>
              <span className="font-mono text-xs text-[var(--accent)]">
                Cultural Collection · {culturalProducts.length} items
              </span>
              <h2 className="mt-3 font-editorial text-4xl sm:text-5xl xl:text-[3.75rem] text-white leading-[1.04]">
                Cultural prints, lamps &amp; heritage plaques
              </h2>
              <p className="mt-4 text-base text-[var(--ink-on-dark-muted)] leading-relaxed max-w-[48ch]">
                Printed at 0.12 mm layer detail in sandstone alabaster, walnut composite, and silk gold. Order standard pieces online or message us on WhatsApp for custom family names and festive bulk orders.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link href="/cultural">
                <Button variant="accent" size="lg">
                  <span>Enter Cultural Tab</span>
                  <IconArrowRight size={16} />
                </Button>
              </Link>
              <a href={culturalWaUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="whatsapp" size="lg">
                  <IconWhatsApp size={17} />
                  <span>WhatsApp Cultural Order</span>
                </Button>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <Link
              href="/products/sculpted-ganesha-mandir-murti"
              className="group relative aspect-[4/3] sm:aspect-[4/5] rounded-[var(--radius-md)] overflow-hidden bg-black/40 border border-white/10"
            >
              <img
                src="/showcase/cultural-ganesha.jpg"
                alt="Sculpted Ganesha Mandir Murti in sandstone and silk gold"
                className="img-zoom w-full h-full object-cover"
              />
              <div className="cultural-scrim absolute inset-0 pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="font-display font-semibold text-base">
                  Mandir Murtis
                </div>
                <div className="text-xs text-white/75">Alabaster &amp; Gold</div>
              </div>
            </Link>

            <Link
              href="/products/lotus-mandala-festive-diya-lantern"
              className="group relative aspect-[4/3] sm:aspect-[4/5] rounded-[var(--radius-md)] overflow-hidden bg-black/40 border border-white/10"
            >
              <img
                src="/showcase/cultural-diya-lamp.jpg"
                alt="Lotus Mandala Festive Diya Lantern"
                className="img-zoom w-full h-full object-cover"
              />
              <div className="cultural-scrim absolute inset-0 pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="font-display font-semibold text-base">
                  Mandala Diya Light
                </div>
                <div className="text-xs text-white/75">Shadow-cast PETG</div>
              </div>
            </Link>

            <Link
              href="/products/classical-temple-shikhara-model"
              className="group relative aspect-[4/3] sm:aspect-[4/5] rounded-[var(--radius-md)] overflow-hidden bg-black/40 border border-white/10"
            >
              <img
                src="/showcase/cultural-temple.jpg"
                alt="Classical Temple Shikhara Architectural Model"
                className="img-zoom w-full h-full object-cover"
              />
              <div className="cultural-scrim absolute inset-0 pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="font-display font-semibold text-base">
                  Shikhara Miniatures
                </div>
                <div className="text-xs text-white/75">0.12 mm architecture</div>
              </div>
            </Link>
          </div>
          </div>
        </Reveal>
      </section>

      {/* 5. Interactive Dark Filament Specification Bench (Separated Card) */}
      {colors.length > 0 && (
        <FilamentAtelierWall
          colors={colors}
          heading={config.homepage.filamentHeading}
          subheading={config.homepage.filamentSubheading}
          contact={config.contact}
          businessName={config.brand.businessName}
        />
      )}

      {/* 6. Direct WhatsApp Custom Desk + Live PIN Serviceability */}
      <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <Reveal className="lg:col-span-6 min-w-0 flex">
            <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-7 sm:p-10 flex flex-col justify-center gap-6 shadow-[var(--shadow-sm)] min-w-0">
            <div>
              <span className="font-mono text-xs text-[var(--wa)]">
                Direct WhatsApp Quote Desk
              </span>
              <h2 className="mt-2.5 font-display font-bold text-3xl text-[var(--ink)]">
                {config.homepage.customCtaHeading}
              </h2>
              <p className="mt-3 text-base text-[var(--ink-muted)] max-w-[54ch] leading-relaxed">
                {config.homepage.customCtaBody}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a href={bespokeWaUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="whatsapp" size="lg">
                  <IconWhatsApp size={18} />
                  <span>Send Custom Brief on WhatsApp</span>
                </Button>
              </a>
              <Link href="/custom-order">
                <Button variant="secondary" size="lg">
                  <span>Upload STL / Web Form</span>
                  <IconArrowRight size={16} />
                </Button>
              </Link>
              <Link href="/track-order">
                <Button variant="ghost" size="lg">
                  Track existing order
                </Button>
              </Link>
            </div>
            </div>
          </Reveal>

          <Reveal delay={0.07} className="lg:col-span-6 flex items-stretch min-w-0">
            <div className="w-full">
              <PincodeChecker currencySymbol={config.brand.currencySymbol} />
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. 4-Column Architectural Process Cards */}
      <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16">
        <Reveal>
          <div className="w-full mb-10 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display font-bold text-3xl text-[var(--ink)]">
              {config.homepage.processHeading}
            </h2>
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              Online checkout &amp; WhatsApp studio desk
            </span>
          </div>
        </Reveal>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {config.homepage.processSteps.map((step, index) => (
            <StaggerItem key={index} index={index}>
              <div className="h-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-7 flex flex-col gap-3 shadow-[var(--shadow-sm)] card-hover">
                <span className="font-mono text-2xl font-bold text-[var(--accent)] tabular-nums">
                  0{index + 1}
                </span>
                <h3 className="font-display font-semibold text-xl text-[var(--ink)]">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {step.description}
                </p>
              </div>
            </StaggerItem>
          ))}
        </div>
      </section>

      {/* 8. Spacious Editorial FAQs */}
      {config.homepage.faqs.length > 0 && (
        <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          <Reveal className="lg:col-span-4">
            <h2 className="font-display font-bold text-3xl text-[var(--ink)]">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-sm text-[var(--ink-muted)] leading-relaxed">
              Clear answers on lead times, filament options, delivery pins, and bulk orders.
            </p>
          </Reveal>
          <Reveal delay={0.07} className="lg:col-span-8">
            <Accordion items={config.homepage.faqs} />
          </Reveal>
        </section>
      )}
    </StorefrontShell>
  );
}
