"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Fields";
import { Live3DPreview } from "@/components/ui/Live3DPreview";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { PincodeChecker } from "@/components/ui/PincodeChecker";
import { trackMetaPixel } from "@/components/storefront/MetaPixel";
import {
  setActiveMicrositeContext,
  trackAnalyticsEvent,
} from "@/lib/analytics-client";
import {
  IconArrowRight,
  IconCart,
  IconCheck,
  IconCopy,
  IconInstagram,
  IconMinus,
  IconPlus,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { useCart, type CartItemCustomization } from "@/lib/cart-context";
import { formatMoney } from "@/lib/format";
import { buildProductEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedProduct } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

export function ProductCustomizerClient({
  product,
  currencySymbol = "₹",
  initialText = "",
  contact,
  businessName = "AMS 3D Printing",
  micrositeId = "",
  promoCouponCode = "",
  whatsappPrefill = "",
}: {
  product: HydratedProduct;
  currencySymbol?: string;
  initialText?: string;
  contact?: SiteConfig["contact"];
  businessName?: string;
  micrositeId?: string;
  promoCouponCode?: string;
  whatsappPrefill?: string;
}) {
  const router = useRouter();
  const { addItem, openCart } = useCart();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id || null
  );
  const [selectedColorId, setSelectedColorId] = useState<string | null>(
    product.colors[0]?.id || null
  );
  const [activeImageUrl, setActiveImageUrl] = useState<string>(
    product.images[0]?.url || ""
  );
  const [visualMode, setVisualMode] = useState<"photo" | "preview3d">(
    product.images.length > 0 ? "photo" : product.show3dPreview ? "preview3d" : "photo"
  );
  const [quantity, setQuantity] = useState(1);

  const [customValues, setCustomValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const opt of product.customOptions) {
      if (
        initialText &&
        opt.fieldType === "text" &&
        !initial["__primary_set"] &&
        (opt.fieldKey.includes("name") ||
          opt.fieldKey.includes("text") ||
          opt.sortOrder === 0)
      ) {
        initial[opt.fieldKey] = initialText;
        initial["__primary_set"] = "1";
      } else if (
        (opt.fieldType === "select" ||
          opt.fieldType === "radio" ||
          opt.fieldType === "font_picker" ||
          opt.fieldType === "color_picker") &&
        opt.choices.length > 0
      ) {
        initial[opt.fieldKey] = opt.choices[0].value;
      } else if (opt.fieldType === "checkbox") {
        initial[opt.fieldKey] = "false";
      } else {
        initial[opt.fieldKey] = "";
      }
    }
    delete initial["__primary_set"];
    return initial;
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showStickyMobileBar, setShowStickyMobileBar] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyMobileBar(window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (showStickyMobileBar) {
      document.body.dataset.stickyBuybar = "true";
    } else {
      delete document.body.dataset.stickyBuybar;
    }
    return () => {
      delete document.body.dataset.stickyBuybar;
    };
  }, [showStickyMobileBar]);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
        return;
      }
    } catch {
      // fall through to copy
    }
    try {
      await navigator.clipboard.writeText(url);
      sileo.success({ title: "Link copied", description: "Ready to share." });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    trackMetaPixel("ViewContent", {
      content_name: product.name,
      content_ids: [product.sku || product.id],
      content_type: "product",
      value: Number((product.basePricePaise / 100).toFixed(2)),
      currency: "INR",
    });
    trackAnalyticsEvent({
      eventType: "product_view",
      productId: product.id,
      micrositeId,
    });
  }, [product.id, product.name, product.sku, product.basePricePaise, micrositeId]);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || null;
  const selectedColor =
    product.colors.find((c) => c.id === selectedColorId) || null;

  const handleSelectColor = (colorId: string) => {
    setSelectedColorId(colorId);
    const matchingImg = product.images.find((img) => img.colorId === colorId);
    if (matchingImg) {
      setActiveImageUrl(matchingImg.url);
      setVisualMode("photo");
    }
  };

  const pricing = useMemo(() => {
    let unit = product.basePricePaise;
    if (selectedVariant) unit += selectedVariant.priceDeltaPaise;
    if (selectedColor) unit += selectedColor.surchargePaise;

    const breakdown: CartItemCustomization[] = [];

    for (const opt of product.customOptions) {
      const val = (customValues[opt.fieldKey] || "").trim();
      const isFilled =
        opt.fieldType === "checkbox" ? val === "true" : val.length > 0;
      if (!isFilled) continue;

      let delta = opt.priceDeltaPaise;
      let displayValue = val === "true" ? "Yes" : val;
      let hex: string | undefined;

      if (opt.choices.length > 0) {
        const choice = opt.choices.find(
          (c) => c.value === val || c.label === val
        );
        if (choice) {
          displayValue = choice.label;
          if (choice.priceDeltaPaise) delta += choice.priceDeltaPaise;
          if (choice.hex) hex = choice.hex;
        }
      }

      unit += delta;
      breakdown.push({
        fieldKey: opt.fieldKey,
        label: opt.label,
        value: val,
        displayValue,
        priceDeltaPaise: delta,
        hex,
      });
    }

    return {
      unitPricePaise: Math.max(0, unit),
      totalPricePaise: Math.max(0, unit) * quantity,
      breakdown,
    };
  }, [product, selectedVariant, selectedColor, customValues, quantity]);

  const primaryTextOpt =
    product.customOptions.find(
      (o) =>
        o.fieldType === "text" &&
        (o.fieldKey.includes("name") ||
          o.fieldKey.includes("text") ||
          o.fieldKey.includes("title"))
    ) || product.customOptions.find((o) => o.fieldType === "text");

  const subtitleOpt = product.customOptions.find(
    (o) =>
      o.id !== primaryTextOpt?.id &&
      (o.fieldKey.includes("sub") ||
        o.fieldKey.includes("role") ||
        o.fieldKey.includes("line"))
  );

  const accentColorOpt = product.customOptions.find(
    (o) => o.fieldType === "color_picker"
  );
  const fontOpt = product.customOptions.find(
    (o) => o.fieldType === "font_picker"
  );

  const previewPrimary =
    (primaryTextOpt ? customValues[primaryTextOpt.fieldKey] : "") ||
    product.name.split(" ")[0];
  const previewSubtitle = subtitleOpt
    ? customValues[subtitleOpt.fieldKey]
    : "";
  const previewAccent =
    (accentColorOpt &&
      (accentColorOpt.choices.find(
        (c) => c.value === customValues[accentColorOpt.fieldKey]
      )?.hex ||
        customValues[accentColorOpt.fieldKey])) ||
    (selectedColor?.hex === "#D94E1F" ? "#ECE7DD" : "#EA5B0C");
  const previewFont =
    (fontOpt ? customValues[fontOpt.fieldKey] : "grotesk") || "grotesk";

  const validateAndAdd = (redirectToCheckout = false) => {
    const nextErrors: Record<string, string> = {};
    for (const opt of product.customOptions) {
      const val = (customValues[opt.fieldKey] || "").trim();
      const missing = opt.fieldType === "checkbox" ? val !== "true" : !val;
      if (opt.required && missing) {
        nextErrors[opt.fieldKey] = `Please enter ${opt.label.toLowerCase()}.`;
      }
      if (opt.maxLength && val.length > opt.maxLength) {
        nextErrors[opt.fieldKey] = `Keep under ${opt.maxLength} characters.`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      sileo.warning({
        title: "Customization incomplete",
        description: "Please fill in the highlighted required specifications.",
      });
      return;
    }

    setErrors({});
    if (micrositeId) {
      setActiveMicrositeContext(micrositeId, promoCouponCode);
    }
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: activeImageUrl || product.images[0]?.url || "",
      variantId: selectedVariant?.id || null,
      variantName: selectedVariant?.name || "",
      colorId: selectedColor?.id || null,
      colorName: selectedColor?.name || "",
      colorHex: selectedColor?.hex || "#1B1A18",
      unitPricePaise: pricing.unitPricePaise,
      quantity,
      customizations: pricing.breakdown,
    });

    trackMetaPixel("AddToCart", {
      content_name: product.name,
      content_ids: [product.sku || product.id],
      content_type: "product",
      value: Number((pricing.totalPricePaise / 100).toFixed(2)),
      currency: "INR",
    });
    trackAnalyticsEvent({
      eventType: "add_to_cart",
      productId: product.id,
      micrositeId,
      revenuePaise: pricing.totalPricePaise,
    });

    if (redirectToCheckout) {
      const q = new URLSearchParams();
      if (promoCouponCode) q.set("coupon", promoCouponCode);
      if (micrositeId) q.set("microsite", micrositeId);
      const qs = q.toString();
      router.push(qs ? `/checkout?${qs}` : "/checkout");
      return;
    }

    sileo.success({
      title: "Added to cart",
      description: `${quantity}× ${product.name}`,
      button: {
        title: "Open cart",
        onClick: openCart,
      },
    });
    openCart();
  };

  const handleAddToCart = () => validateAndAdd(false);

  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Left 7 columns: Photo-First Gallery + Optional 3D Preview (strictly gated by product.show3dPreview) */}
      <div className="lg:col-span-7 flex flex-col gap-5 lg:sticky lg:top-24 min-w-0">
        {product.show3dPreview && product.images.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-[var(--ink-muted)]">
              Preview
            </span>
            <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] p-0.5">
              <button
                type="button"
                onClick={() => setVisualMode("photo")}
                className={`min-h-[38px] px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors ${
                  visualMode === "photo"
                    ? "bg-[var(--surface-dark)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Product Photos
              </button>
              <button
                type="button"
                onClick={() => setVisualMode("preview3d")}
                className={`min-h-[38px] px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors ${
                  visualMode === "preview3d"
                    ? "bg-[var(--surface-dark)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Live 3D Preview
              </button>
            </div>
          </div>
        )}

        {visualMode === "preview3d" && product.show3dPreview ? (
          <Live3DPreview
            preset={product.previewPreset}
            primaryText={previewPrimary}
            subtitleText={previewSubtitle}
            baseHex={selectedColor?.hex || "#1B1A18"}
            baseName={selectedColor?.name || "Carbon Black"}
            accentHex={previewAccent}
            fontStyle={previewFont}
            finish={selectedColor?.finish || "matte"}
            dimensionsText={
              selectedVariant?.dimensionsMm || `${product.weightGrams} g`
            }
          />
        ) : activeImageUrl ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden aspect-[4/3] shadow-[var(--shadow-sm)]">
            <img
              src={activeImageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
        ) : product.show3dPreview ? (
          <Live3DPreview
            preset={product.previewPreset}
            primaryText={previewPrimary}
            subtitleText={previewSubtitle}
            baseHex={selectedColor?.hex || "#1B1A18"}
            baseName={selectedColor?.name || "Carbon Black"}
            accentHex={previewAccent}
            fontStyle={previewFont}
            finish={selectedColor?.finish || "matte"}
            dimensionsText={
              selectedVariant?.dimensionsMm || `${product.weightGrams} g`
            }
          />
        ) : (
          <div className="border border-[var(--border)] bg-[var(--surface-subtle)] aspect-[4/3] flex flex-col items-center justify-center p-8 text-center">
            <span
              className="w-24 h-24 rounded-full border border-black/15 shadow-md mb-4"
              style={{ backgroundColor: selectedColor?.hex || "#1B1A18" }}
            />
            <span className="font-display font-semibold text-lg text-[var(--ink)]">
              {selectedColor?.name || product.name}
            </span>
            <span className="font-mono text-xs text-[var(--ink-muted)] mt-1">
              {selectedVariant?.dimensionsMm || `${product.weightGrams} g`}
            </span>
          </div>
        )}

        {product.images.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {product.images.map((img) => {
              const active = img.url === activeImageUrl && visualMode === "photo";
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setActiveImageUrl(img.url);
                    setVisualMode("photo");
                  }}
                  className={`w-20 h-20 rounded-[var(--radius-sm)] overflow-hidden border shrink-0 cursor-pointer ${
                    active
                      ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30"
                      : "border-[var(--border)] opacity-80 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.alt || product.name}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}

        {product.instagramPostUrl && (
          <a
            href={product.instagramPostUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-4 py-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-dark)] hover:text-white transition-colors duration-150 flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--bg)] group-hover:bg-white/10 text-[var(--ink)] group-hover:text-white flex items-center justify-center shrink-0 border border-[var(--border)] group-hover:border-white/15">
                <IconInstagram size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">
                  Featured on Instagram
                </div>
                <div className="text-xs text-[var(--ink-muted)] group-hover:text-white/75 truncate">
                  Watch the finished print reel on Instagram
                </div>
              </div>
            </div>
            <IconArrowRight size={16} className="shrink-0" />
          </a>
        )}
      </div>

      {/* Right 5 columns: Configuration & Add to Cart */}
      <div className="lg:col-span-5 flex flex-col gap-6 p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--border)] shadow-[var(--shadow-sm)] min-w-0 bg-[var(--surface)]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border)] text-xs">
            <span className="font-medium text-[var(--ink)]">
              {product.categoryName}
            </span>
            <span className="font-mono text-[var(--ink-muted)]">
              {selectedVariant?.sku || product.sku} · {product.leadTimeDays}d print
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)] tracking-tight leading-tight min-w-0">
              {product.name}
            </h1>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Share product link"
              title="Copy or share link"
              className="btn-press shrink-0 mt-1 w-9 h-9 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center justify-center cursor-pointer"
            >
              <IconCopy size={15} />
            </button>
          </div>

          <p className="mt-3 text-base text-[var(--ink-muted)] leading-relaxed">
            {product.shortDescription || product.description}
          </p>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="font-display font-bold text-3xl text-[var(--ink)] tabular-nums">
              {formatMoney(pricing.unitPricePaise, currencySymbol)}
            </span>
            {product.compareAtPricePaise &&
              product.compareAtPricePaise > pricing.unitPricePaise && (
                <span className="text-base text-[var(--ink-muted)] line-through tabular-nums">
                  {formatMoney(product.compareAtPricePaise, currencySymbol)}
                </span>
              )}
            <span className="text-xs text-[var(--ink-muted)]">
              Dispatches in {product.leadTimeDays} working days
            </span>
          </div>
        </div>

        {/* Size / Variant Picker */}
        {product.variants.length > 0 && (
          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--border)]">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Size &amp; configuration
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.variants.map((v) => {
                const active = v.id === selectedVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!v.inStock}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`btn-press text-left p-3.5 rounded-[var(--radius-md)] border cursor-pointer transition-colors duration-150 ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                        : "border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--ink-muted)]"
                    } disabled:opacity-50`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--ink)] min-w-0">
                        {v.name}
                      </span>
                      {v.priceDeltaPaise !== 0 && (
                        <span className="text-xs font-mono text-[var(--ink-muted)] tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                          +{formatMoney(v.priceDeltaPaise, currencySymbol)}
                        </span>
                      )}
                    </div>
                    {v.dimensionsMm && (
                      <div className="text-xs font-mono text-[var(--ink-muted)] mt-1">
                        {v.dimensionsMm}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Filament Color Selector */}
        {product.colors.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-4 border-t border-[var(--border)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--ink)]">
                Filament color
              </span>
              {selectedColor && (
                <span className="text-xs text-[var(--ink-muted)]">
                  {selectedColor.name} · {selectedColor.materialType} ({selectedColor.finish})
                  {selectedColor.surchargePaise > 0
                    ? ` +${formatMoney(selectedColor.surchargePaise, currencySymbol)}`
                    : ""}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => {
                const active = c.id === selectedColor?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectColor(c.id)}
                    className={`btn-press min-h-[40px] px-3 py-1.5 rounded-[var(--radius-md)] border inline-flex items-center gap-2 text-sm cursor-pointer ${
                      active
                        ? "border-[var(--ink)] bg-[var(--bg)] ring-2 ring-[var(--accent)]/35 font-medium"
                        : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Dynamic Admin-Defined Customization Options */}
        {product.customOptions.length > 0 && (
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-5 flex flex-col gap-4">
            <div className="font-display font-semibold text-base text-[var(--ink)]">
              Personalize your print
            </div>

            {product.customOptions.map((opt) => {
              const val = customValues[opt.fieldKey] || "";
              const setVal = (next: string) => {
                setCustomValues((prev) => ({ ...prev, [opt.fieldKey]: next }));
                if (errors[opt.fieldKey]) {
                  setErrors((prev) => {
                    const copy = { ...prev };
                    delete copy[opt.fieldKey];
                    return copy;
                  });
                }
              };

              const priceBadge =
                opt.priceDeltaPaise > 0
                  ? ` (+${formatMoney(opt.priceDeltaPaise, currencySymbol)})`
                  : "";

              if (opt.fieldType === "text" || opt.fieldType === "number") {
                return (
                  <Input
                    key={opt.id}
                    type={opt.fieldType === "number" ? "number" : "text"}
                    label={`${opt.label}${priceBadge}`}
                    required={opt.required}
                    placeholder={opt.placeholder}
                    maxLength={opt.maxLength ?? undefined}
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    hint={
                      opt.maxLength
                        ? `${opt.helpText} (${val.length}/${opt.maxLength})`.trim()
                        : opt.helpText
                    }
                    error={errors[opt.fieldKey]}
                  />
                );
              }

              if (opt.fieldType === "textarea") {
                return (
                  <Textarea
                    key={opt.id}
                    label={`${opt.label}${priceBadge}`}
                    required={opt.required}
                    placeholder={opt.placeholder}
                    maxLength={opt.maxLength ?? undefined}
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    hint={opt.helpText}
                    error={errors[opt.fieldKey]}
                  />
                );
              }

              if (opt.fieldType === "select") {
                return (
                  <Select
                    key={opt.id}
                    label={`${opt.label}${priceBadge}`}
                    required={opt.required}
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    hint={opt.helpText}
                    error={errors[opt.fieldKey]}
                  >
                    {opt.choices.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                        {ch.priceDeltaPaise
                          ? ` (+${formatMoney(ch.priceDeltaPaise, currencySymbol)})`
                          : ""}
                      </option>
                    ))}
                  </Select>
                );
              }

              if (opt.fieldType === "radio" || opt.fieldType === "font_picker") {
                return (
                  <div key={opt.id} className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-[var(--ink)]">
                      {opt.label}
                      {priceBadge}
                      {opt.required && (
                        <span className="text-[var(--accent)] ml-1">*</span>
                      )}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {opt.choices.map((ch) => {
                        const selected = val === ch.value;
                        const choiceStr = `${ch.value} ${ch.label}`.toLowerCase();
                        const choiceFontClass =
                          opt.fieldType === "font_picker"
                            ? choiceStr.includes("script") || choiceStr.includes("cursive")
                              ? "font-script text-base"
                              : choiceStr.includes("mono")
                              ? "font-mono text-xs"
                              : choiceStr.includes("serif") || choiceStr.includes("editorial")
                              ? "font-editorial text-base"
                              : "font-display font-semibold"
                            : "";
                        return (
                          <button
                            key={ch.value}
                            type="button"
                            onClick={() => setVal(ch.value)}
                            className={`btn-press min-h-[40px] px-3.5 rounded-[var(--radius-md)] border text-sm cursor-pointer ${choiceFontClass} ${
                              selected
                                ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                                : "bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)]"
                            }`}
                          >
                            {ch.label}
                            {ch.priceDeltaPaise
                              ? ` (+${formatMoney(ch.priceDeltaPaise, currencySymbol)})`
                              : ""}
                          </button>
                        );
                      })}
                    </div>
                    {opt.helpText && (
                      <p className="text-xs text-[var(--ink-muted)]">{opt.helpText}</p>
                    )}
                    {errors[opt.fieldKey] && (
                      <p className="text-xs text-[var(--danger)]">{errors[opt.fieldKey]}</p>
                    )}
                  </div>
                );
              }

              if (opt.fieldType === "color_picker") {
                return (
                  <div key={opt.id} className="flex flex-col gap-2">
                    <span className="text-sm font-medium text-[var(--ink)]">
                      {opt.label}
                      {priceBadge}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {opt.choices.map((ch) => {
                        const selected = val === ch.value;
                        return (
                          <button
                            key={ch.value}
                            type="button"
                            onClick={() => setVal(ch.value)}
                            className={`btn-press min-h-[40px] px-3 rounded-[var(--radius-md)] border text-sm inline-flex items-center gap-2 cursor-pointer ${
                              selected
                                ? "border-[var(--accent)] bg-[var(--accent-soft)]/50 font-medium"
                                : "border-[var(--border)] bg-[var(--surface)]"
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-black/20"
                              style={{ backgroundColor: ch.hex || ch.value }}
                            />
                            <span>{ch.label}</span>
                            {ch.priceDeltaPaise ? (
                              <span className="text-xs font-mono text-[var(--ink-muted)]">
                                +{formatMoney(ch.priceDeltaPaise, currencySymbol)}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                    {opt.helpText && (
                      <p className="text-xs text-[var(--ink-muted)]">{opt.helpText}</p>
                    )}
                  </div>
                );
              }

              if (opt.fieldType === "checkbox") {
                const checked = val === "true";
                return (
                  <label
                    key={opt.id}
                    className="flex items-start gap-3 p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setVal(e.target.checked ? "true" : "false")}
                      className="mt-1 w-4 h-4 accent-[var(--accent)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[var(--ink)]">
                        {opt.label}
                        {priceBadge}
                      </div>
                      {opt.helpText && (
                        <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                          {opt.helpText}
                        </div>
                      )}
                    </div>
                  </label>
                );
              }

              if (opt.fieldType === "file_upload") {
                return (
                  <div key={opt.id} className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-[var(--ink)]">
                      {opt.label}
                      {priceBadge}
                      {opt.required && (
                        <span className="text-[var(--accent)] ml-1">*</span>
                      )}
                    </span>
                    <MediaUploader
                      endpoint="/api/uploads/public"
                      value={val}
                      onChange={setVal}
                      label="Upload reference image, logo, or STL"
                      hint={opt.helpText || "PNG, JPG, SVG, PDF, or STL up to 10 MB"}
                    />
                    {errors[opt.fieldKey] && (
                      <p className="text-xs text-[var(--danger)]">{errors[opt.fieldKey]}</p>
                    )}
                  </div>
                );
              }

              return null;
            })}
          </div>
        )}

        {/* Quantity + Buy Now + Add to Cart + Direct WhatsApp */}
        <div className="flex flex-col gap-3">
          {promoCouponCode && (
            <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--ink)] font-medium">
                Offer code ready for this item:
              </span>
              <span className="font-mono font-bold text-[var(--accent)] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--accent)]/30">
                {promoCouponCode}
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="inline-flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] px-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <IconMinus size={16} />
              </button>
              <span className="w-10 text-center font-mono font-semibold text-base tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(200, q + 1))}
                className="w-11 h-11 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <IconPlus size={16} />
              </button>
            </div>

            {micrositeId ? (
              <>
                <Button
                  variant="accent"
                  size="lg"
                  onClick={() => validateAndAdd(true)}
                  className="flex-1"
                >
                  <span>
                    Buy Now · {formatMoney(pricing.totalPricePaise, currencySymbol)}
                  </span>
                  <IconArrowRight size={17} />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleAddToCart}
                >
                  <IconCart size={18} />
                  <span>Add to cart</span>
                </Button>
              </>
            ) : (
              <Button
                variant="accent"
                size="lg"
                onClick={handleAddToCart}
                className="flex-1"
              >
                <IconCart size={18} />
                <span>
                  Add to cart · {formatMoney(pricing.totalPricePaise, currencySymbol)}
                </span>
              </Button>
            )}
          </div>

          <a
            href={buildWhatsAppUrl(
              contact,
              buildProductEnquiryMessage({
                businessName,
                productName: product.name,
                sku: selectedVariant?.sku || product.sku,
                variantName: selectedVariant?.name,
                colorName: selectedColor?.name,
                quantity,
                totalFormatted: formatMoney(pricing.totalPricePaise, currencySymbol),
                note: whatsappPrefill || undefined,
                customizations: pricing.breakdown.map((b) => ({
                  label: b.label,
                  displayValue: b.displayValue,
                })),
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full"
          >
            <Button variant="whatsapp" size="lg" fullWidth>
              <IconWhatsApp size={18} />
              <span>Order this on WhatsApp</span>
            </Button>
          </a>
          <p className="text-xs text-[var(--ink-muted)]">
            Need a custom size, logo, or small batch? Your chosen color, size, and text are included in the message automatically.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <IconCheck size={13} className="text-[var(--ok)]" />
              Multi-color, never painted
            </span>
            <span className="inline-flex items-center gap-1">
              <IconCheck size={13} className="text-[var(--ok)]" />
              Packed with care
            </span>
            <span className="inline-flex items-center gap-1">
              <IconCheck size={13} className="text-[var(--ok)]" />
              Printed in {product.leadTimeDays} to {product.leadTimeDays + 2} days
            </span>
          </div>
        </div>

        {/* Inline PIN Code Checker */}
        <PincodeChecker
          subtotalPaise={pricing.totalPricePaise}
          currencySymbol={currencySymbol}
          compact
        />

        {/* Specs & Description */}
        <div className="pt-4 border-t border-[var(--border)] space-y-4">
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            Print specifications
          </h2>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            {product.description}
          </p>
          <dl className="grid grid-cols-2 gap-3 text-sm rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4">
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Weight</dt>
              <dd className="font-mono font-medium text-[var(--ink)] tabular-nums">
                {selectedVariant?.weightGrams || product.weightGrams} g
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Dimensions</dt>
              <dd className="font-mono font-medium text-[var(--ink)]">
                {selectedVariant?.dimensionsMm || "Custom fit"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Print time</dt>
              <dd className="font-medium text-[var(--ink)] inline-flex items-center gap-1">
                <IconCheck size={14} className="text-[var(--ok)]" />
                {product.leadTimeDays} working days
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Finish detail</dt>
              <dd className="font-mono font-medium text-[var(--ink)]">0.12 to 0.20 mm</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Mobile Sticky Bottom Buy Bar */}
      {showStickyMobileBar && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md px-4 pt-2.5 pb-safe shadow-[var(--shadow-lg)] flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--ink-muted)] truncate">
              {product.name}
            </div>
            <div className="font-display font-bold text-base text-[var(--ink)] tabular-nums">
              {formatMoney(pricing.totalPricePaise, currencySymbol)}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppUrl(
                contact,
                buildProductEnquiryMessage({
                  businessName,
                  productName: product.name,
                  sku: selectedVariant?.sku || product.sku,
                  variantName: selectedVariant?.name,
                  colorName: selectedColor?.name,
                  quantity,
                  totalFormatted: formatMoney(pricing.totalPricePaise, currencySymbol),
                  note: whatsappPrefill || undefined,
                  customizations: pricing.breakdown.map((b) => ({
                    label: b.label,
                    displayValue: b.displayValue,
                  })),
                })
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Order on WhatsApp"
              className="btn-press w-11 h-11 rounded-[var(--radius-md)] bg-[var(--wa)] text-white inline-flex items-center justify-center"
            >
              <IconWhatsApp size={18} />
            </a>
            <Button
              variant="accent"
              size="md"
              onClick={() => (micrositeId ? validateAndAdd(true) : handleAddToCart())}
            >
              {micrositeId ? "Buy Now" : "Add to cart"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
