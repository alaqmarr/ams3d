"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Live3DPreview } from "@/components/ui/Live3DPreview";
import { IconInstagram, IconWhatsApp } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";
import { buildProductEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedProduct } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

export function ProductCard({
  product,
  currencySymbol = "₹",
  contact,
  businessName = "AMS 3D Printing",
}: {
  product: HydratedProduct;
  currencySymbol?: string;
  contact?: SiteConfig["contact"];
  businessName?: string;
}) {
  const [selectedColorId, setSelectedColorId] = useState<string | null>(
    product.colors[0]?.id || null
  );

  const selectedColor =
    product.colors.find((c) => c.id === selectedColorId) || product.colors[0];

  const colorMatchedImage =
    product.images.find((img) => img.colorId && img.colorId === selectedColor?.id) ||
    product.images[0];

  const specBadge =
    product.variants[0]?.dimensionsMm ||
    (product.weightGrams ? `${product.weightGrams} g` : product.sku);

  const discountPct =
    product.compareAtPricePaise &&
    product.compareAtPricePaise > product.basePricePaise
      ? Math.round(
          ((product.compareAtPricePaise - product.basePricePaise) * 100) /
            product.compareAtPricePaise
        )
      : 0;

  const directWaUrl = buildWhatsAppUrl(
    contact,
    buildProductEnquiryMessage({
      businessName,
      productName: product.name,
      sku: product.sku,
      variantName: product.variants[0]?.name,
      colorName: selectedColor?.name,
      quantity: 1,
      totalFormatted: formatMoney(product.basePricePaise, currencySymbol),
    })
  );

  return (
    <article className="card-interactive rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow-sm)] flex flex-col min-w-0">
      <div className="relative overflow-hidden bg-[var(--surface-subtle)] aspect-[5/4] border-b border-[var(--border)]">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          {colorMatchedImage ? (
            <img
              src={colorMatchedImage.url}
              alt={colorMatchedImage.alt || product.name}
              loading="lazy"
              decoding="async"
              className="img-zoom w-full h-full object-cover"
            />
          ) : product.show3dPreview ? (
            <div className="w-full h-full flex items-center justify-center p-4">
              <Live3DPreview
                preset={product.previewPreset}
                primaryText={
                  product.previewPreset === "keychain" ? "AMS 3D" : "Custom Name"
                }
                baseHex={selectedColor?.hex || "#1B1A18"}
                baseName={selectedColor?.name || "Carbon Black"}
                accentHex={
                  selectedColor?.hex === "#D94E1F" ? "#ECE7DD" : "#EA5B0C"
                }
                finish={selectedColor?.finish || "matte"}
                dimensionsText={specBadge}
                compact
              />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[var(--surface-subtle)]">
              <span
                className="w-16 h-16 rounded-full border border-black/15 shadow-sm mb-3"
                style={{ backgroundColor: selectedColor?.hex || "#1B1A18" }}
              />
              <span className="font-mono text-xs text-[var(--ink-muted)]">
                {specBadge}
              </span>
            </div>
          )}
        </Link>

        {discountPct > 0 && (
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--accent)] text-white text-xs font-mono font-bold shadow-sm">
            Save {discountPct}%
          </span>
        )}

        {product.instagramPostUrl && (
          <a
            href={product.instagramPostUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${product.name} post on Instagram`}
            className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-[var(--radius-sm)] bg-black/75 hover:bg-[var(--surface-dark)] text-white text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-sm border border-white/15"
          >
            <IconInstagram size={12} />
            <span>See on IG</span>
          </a>
        )}
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
          <span className="truncate font-medium">{product.categoryName}</span>
          <span className="font-mono tabular-nums shrink-0">{specBadge}</span>
        </div>

        <Link href={`/products/${product.slug}`} className="group">
          <h3 className="font-display font-semibold text-lg text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors duration-150 line-clamp-2">
            {product.name}
          </h3>
        </Link>

        {product.shortDescription && (
          <p className="text-sm text-[var(--ink-muted)] line-clamp-2">
            {product.shortDescription}
          </p>
        )}

        {product.colors.length > 0 && (
          <div className="flex items-center flex-wrap gap-1 pt-0.5">
            {product.colors.slice(0, 6).map((c) => {
              const active = c.id === selectedColor?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={`${c.name} (${c.materialType})`}
                  aria-label={`Preview ${product.name} in ${c.name}`}
                  onClick={() => setSelectedColorId(c.id)}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full cursor-pointer group"
                >
                  <span
                    className={`w-5 h-5 rounded-full border transition-transform duration-150 ${
                      active
                        ? "ring-2 ring-[var(--accent)] ring-offset-1 scale-110 border-black/25"
                        : "border-black/20 group-hover:scale-105"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                </button>
              );
            })}
            {product.colors.length > 6 && (
              <span className="text-xs font-mono text-[var(--ink-muted)] ml-1">
                +{product.colors.length - 6}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4 border-t border-[var(--border)] flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display font-bold text-lg text-[var(--ink)] tabular-nums">
                {formatMoney(product.basePricePaise, currencySymbol)}
              </span>
              {product.compareAtPricePaise &&
                product.compareAtPricePaise > product.basePricePaise && (
                  <span className="text-xs text-[var(--ink-muted)] line-through tabular-nums">
                    {formatMoney(product.compareAtPricePaise, currencySymbol)}
                  </span>
                )}
            </div>
            <span className="text-xs font-mono text-[var(--ink-muted)]">
              {product.leadTimeDays}d print
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={`/products/${product.slug}`}
              className="btn-press min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--surface-dark)] hover:text-white hover:border-[var(--surface-dark)] text-xs font-semibold text-[var(--ink)] flex items-center justify-center transition-colors duration-150"
            >
              Customize
            </Link>
            <a
              href={directWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--wa)]/35 bg-[var(--wa-soft)] hover:bg-[var(--wa)] text-[var(--wa)] hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150"
            >
              <IconWhatsApp size={14} />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
