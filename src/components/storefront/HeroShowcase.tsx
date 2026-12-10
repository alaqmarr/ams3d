"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Live3DPreview } from "@/components/ui/Live3DPreview";
import { Button } from "@/components/ui/Button";
import { IconArrowRight, IconWhatsApp } from "@/components/ui/Icons";
import {
  buildGeneralEnquiryMessage,
  buildProductEnquiryMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import type { HydratedColor } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

export function HeroShowcase({
  config,
  colors,
  targetProductSlug,
}: {
  config: SiteConfig;
  colors: HydratedColor[];
  targetProductSlug?: string;
}) {
  const [mode, setMode] = useState<"photo" | "studio3d">("photo");
  const [nameText, setNameText] = useState(
    config.homepage.heroDefaultText || "Your Name"
  );
  const [subtitleText, setSubtitleText] = useState("Custom 3D Print");

  const defaultBase =
    colors.find((c) => c.hex.toLowerCase() === "#1b1a18") ||
    colors[1] ||
    colors[0] || {
      id: "default-base",
      name: "Carbon Black",
      hex: "#1B1A18",
      finish: "matte" as const,
      materialType: "PLA+",
      surchargePaise: 0,
      inStock: true,
    };

  const defaultAccent =
    colors.find((c) => c.hex.toLowerCase() === "#d94e1f") ||
    colors[0] || {
      id: "default-accent",
      name: "Molten Terracotta",
      hex: "#EA5B0C",
      finish: "matte" as const,
      materialType: "PLA+",
      surchargePaise: 0,
      inStock: true,
    };

  const [baseColor, setBaseColor] = useState(defaultBase);
  const [accentHex, setAccentHex] = useState(defaultAccent.hex);
  const [fontStyle, setFontStyle] = useState<"grotesk" | "script" | "mono">("grotesk");
  const activeColors = (colors.length > 0 ? colors : [defaultAccent]).slice(0, 6);

  const heroWhatsAppUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "a custom 3D printed order, personalized nameplate, or custom STL quote"
    )
  );

  const workbenchWhatsAppUrl = buildWhatsAppUrl(
    config.contact,
    buildProductEnquiryMessage({
      businessName: config.brand.businessName,
      productName: "Custom 3D Desk Nameplate",
      colorName: `${baseColor.name} base`,
      customizations: [
        { label: "Primary Text", displayValue: nameText },
        { label: "Subtitle", displayValue: subtitleText },
        {
          label: "Lettering Font",
          displayValue:
            fontStyle === "script"
              ? "Cursive Script"
              : fontStyle === "mono"
              ? "Technical Mono"
              : "Modern Bold",
        },
        { label: "Accent Hex", displayValue: accentHex.toUpperCase() },
      ],
      note: "Built in homepage 3D Nameplate Lab",
    })
  );

  return (
    <section className="relative w-full min-h-[78svh] lg:min-h-[82svh] flex flex-col justify-between overflow-hidden bg-[var(--surface-dark)] border-b border-white/10">
      {mode === "photo" ? (
        <>
          <img
            src="/showcase/hero-studio.jpg"
            alt="AMS 3D Printing custom desk nameplates, fluted planter, and geometric lotus lamp"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="hero-scrim absolute inset-0 pointer-events-none" />

          <div className="relative z-10 w-full flex-1 px-4 sm:px-6 lg:px-10 py-12 lg:py-16 flex flex-col justify-center">
            <div className="max-w-3xl flex flex-col gap-6 hero-enter">
              {config.brand.tagline && (
                <p className="font-script text-2xl sm:text-3xl text-[#F7A36A] drop-shadow-sm">
                  {config.brand.tagline}
                </p>
              )}
              <h1 className="font-display font-bold text-4xl sm:text-6xl xl:text-[4.75rem] text-white tracking-[-0.03em] leading-[0.98]">
                {config.homepage.heroTitle}
              </h1>
              <p className="text-base sm:text-xl text-white/80 max-w-[46ch] leading-relaxed">
                {config.homepage.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/products">
                  <Button variant="accent" size="lg">
                    <span>{config.homepage.heroPrimaryCta}</span>
                    <IconArrowRight size={17} />
                  </Button>
                </Link>
                <a
                  href={heroWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="whatsapp" size="lg">
                    <IconWhatsApp size={18} />
                    <span>Order on WhatsApp</span>
                  </Button>
                </a>
                <Link
                  href="/cultural"
                  className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 px-2 py-2.5 inline-flex items-center"
                >
                  Browse Cultural Collection
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="relative z-10 w-full flex-1 px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[var(--surface-dark)] text-[var(--ink-on-dark)]">
          <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
            <h1 className="font-display font-bold text-3xl sm:text-5xl text-white tracking-tight leading-[1.02]">
              Try your name in 3D
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-on-dark-muted)] max-w-[44ch]">
              Type your name, pick your colors, and see how it looks right away. Then buy online or send it on WhatsApp.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={24}
                value={nameText}
                onChange={(e) => setNameText(e.target.value)}
                placeholder="Your name or brand"
                aria-label="Custom nameplate text"
                className="w-full min-h-[44px] px-3.5 rounded-[var(--radius-md)] border border-white/20 bg-white/10 text-base text-white placeholder:text-white/45"
              />
              <input
                type="text"
                maxLength={28}
                value={subtitleText}
                onChange={(e) => setSubtitleText(e.target.value)}
                placeholder="Role or subtitle"
                aria-label="Custom subtitle"
                className="w-full min-h-[44px] px-3.5 rounded-[var(--radius-md)] border border-white/20 bg-white/10 text-base text-white placeholder:text-white/45"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--ink-on-dark-muted)]">Base:</span>
                {activeColors.map((c) => (
                  <button
                    key={`hb-${c.id}`}
                    type="button"
                    onClick={() => setBaseColor(c)}
                    aria-label={`Base ${c.name}`}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      c.hex === baseColor.hex
                        ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface-dark)] border-white/40"
                        : "border-white/25"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--ink-on-dark-muted)]">Text:</span>
                {activeColors.slice(0, 4).map((c) => (
                  <button
                    key={`ht-${c.id}`}
                    type="button"
                    onClick={() => setAccentHex(c.hex)}
                    aria-label={`Text ${c.name}`}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      c.hex === accentHex
                        ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--surface-dark)] border-white/40"
                        : "border-white/25"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--ink-on-dark-muted)]">Font:</span>
                {(
                  [
                    { id: "grotesk", label: "Bold", cls: "font-display font-bold" },
                    { id: "script", label: "Cursive", cls: "font-script text-base" },
                    { id: "mono", label: "Mono", cls: "font-mono text-xs" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFontStyle(f.id)}
                    className={`px-2.5 min-h-[28px] rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-colors ${
                      fontStyle === f.id
                        ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                        : "bg-white/10 text-white/80 border-white/20 hover:bg-white/15"
                    } ${f.cls}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {targetProductSlug && (
                <Link
                  href={`/products/${targetProductSlug}?text=${encodeURIComponent(nameText)}`}
                >
                  <Button variant="accent" size="md">
                    <span>Configure &amp; Buy</span>
                    <IconArrowRight size={15} />
                  </Button>
                </Link>
              )}
              <a
                href={workbenchWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="whatsapp" size="md">
                  <IconWhatsApp size={16} />
                  <span>Send on WhatsApp</span>
                </Button>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[var(--surface)] p-4 sm:p-6 rounded-[var(--radius-md)]">
            <Live3DPreview
              preset="nameplate"
              primaryText={nameText}
              subtitleText={subtitleText}
              baseHex={baseColor.hex}
              baseName={baseColor.name}
              accentHex={accentHex}
              fontStyle={fontStyle}
              finish={baseColor.finish}
            />
          </div>
        </div>
      )}

      {/* Bottom 100%-Width Architectural Rail */}
      <div className="relative z-10 w-full border-t border-white/15 bg-black/75 backdrop-blur-md px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-on-dark)]">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <div>
            <span className="font-mono font-semibold text-white">0.12 mm</span>{" "}
            <span className="text-[var(--ink-on-dark-muted)]">smooth print finish</span>
          </div>
          <div>
            <span className="font-mono font-semibold text-white">Multi-color</span>{" "}
            <span className="text-[var(--ink-on-dark-muted)]">colors fused in, never painted</span>
          </div>
          <div>
            <span className="font-mono font-semibold text-white">Printed to order</span>{" "}
            <span className="text-[var(--ink-on-dark-muted)]">ships across India</span>
          </div>
        </div>

        <div className="inline-flex rounded-[var(--radius-sm)] border border-white/20 bg-black/50 p-0.5">
          <button
            type="button"
            onClick={() => setMode("photo")}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-[var(--radius-sm)] cursor-pointer transition-colors duration-150 ${
              mode === "photo"
                ? "bg-[var(--accent)] text-white"
                : "text-white/75 hover:text-white"
            }`}
          >
            Photos
          </button>
          <button
            type="button"
            onClick={() => setMode("studio3d")}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-[var(--radius-sm)] cursor-pointer transition-colors duration-150 ${
              mode === "studio3d"
                ? "bg-[var(--accent)] text-white"
                : "text-white/75 hover:text-white"
            }`}
          >
            3D Name Preview
          </button>
        </div>
      </div>
    </section>
  );
}
