"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { HoldConfirmButton } from "@/components/ui/HoldConfirmButton";
import { Input, Select, Switch, Textarea } from "@/components/ui/Fields";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { IconPlus, IconTrash } from "@/components/ui/Icons";
import type { HydratedColor, HydratedProduct } from "@/lib/catalog";
import type { CulturalTradition } from "@/lib/settings";

interface VariantDraft {
  id?: string;
  name: string;
  sku: string;
  priceDeltaRupees: string;
  dimensionsMm: string;
  weightGrams: string;
  inStock: boolean;
}

interface CustomChoiceDraft {
  label: string;
  value: string;
  priceDeltaRupees: string;
  hex: string;
}

interface CustomOptionDraft {
  id?: string;
  fieldKey: string;
  label: string;
  fieldType:
    | "text"
    | "textarea"
    | "select"
    | "radio"
    | "color_picker"
    | "font_picker"
    | "file_upload"
    | "checkbox"
    | "number";
  required: boolean;
  placeholder: string;
  helpText: string;
  maxLength: string;
  priceDeltaRupees: string;
  choices: CustomChoiceDraft[];
}

interface ImageDraft {
  url: string;
  alt: string;
  colorId: string;
}

export function ProductEditorClient({
  initialProduct,
  categories,
  colors,
  culturalTraditions = [],
}: {
  initialProduct: HydratedProduct | null;
  categories: Array<{ id: string; name: string }>;
  colors: HydratedColor[];
  culturalTraditions?: CulturalTradition[];
}) {
  const router = useRouter();
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name || "");
  const [slug, setSlug] = useState(initialProduct?.slug || "");
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId || "");
  const [sku, setSku] = useState(initialProduct?.sku || "");
  const [basePriceRupees, setBasePriceRupees] = useState(
    initialProduct ? String(initialProduct.basePricePaise / 100) : "499"
  );
  const [compareAtRupees, setCompareAtRupees] = useState(
    initialProduct?.compareAtPricePaise
      ? String(initialProduct.compareAtPricePaise / 100)
      : ""
  );
  const [weightGrams, setWeightGrams] = useState(
    String(initialProduct?.weightGrams || 150)
  );
  const [leadTimeDays, setLeadTimeDays] = useState(
    String(initialProduct?.leadTimeDays || 3)
  );
  const [previewPreset, setPreviewPreset] = useState<
    "nameplate" | "keychain" | "stand" | "lamp" | "planter" | "general"
  >(initialProduct?.previewPreset || "nameplate");
  const [shortDescription, setShortDescription] = useState(
    initialProduct?.shortDescription || ""
  );
  const [description, setDescription] = useState(
    initialProduct?.description || ""
  );
  const [isCustomizable, setIsCustomizable] = useState(
    initialProduct?.isCustomizable ?? true
  );
  const [show3dPreview, setShow3dPreview] = useState(
    initialProduct?.show3dPreview ?? false
  );
  const [isCultural, setIsCultural] = useState(
    initialProduct?.isCultural ?? false
  );
  const [culturalTradition, setCulturalTradition] = useState(
    initialProduct?.culturalTradition || ""
  );
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [active, setActive] = useState(initialProduct?.active ?? true);
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || "");
  const [seoDescription, setSeoDescription] = useState(
    initialProduct?.seoDescription || ""
  );
  const [instagramPostUrl, setInstagramPostUrl] = useState(
    initialProduct?.instagramPostUrl || ""
  );
  const [instagramMediaId, setInstagramMediaId] = useState(
    initialProduct?.instagramMediaId || ""
  );
  const [metaCatalogItemId, setMetaCatalogItemId] = useState(
    initialProduct?.metaCatalogItemId || ""
  );

  const [selectedColorIds, setSelectedColorIds] = useState<string[]>(
    initialProduct?.colors.map((c) => c.id) || []
  );

  const [images, setImages] = useState<ImageDraft[]>(
    initialProduct?.images.map((img) => ({
      url: img.url,
      alt: img.alt,
      colorId: img.colorId || "",
    })) || []
  );

  const [variants, setVariants] = useState<VariantDraft[]>(
    initialProduct?.variants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      priceDeltaRupees: String(v.priceDeltaPaise / 100),
      dimensionsMm: v.dimensionsMm,
      weightGrams: String(v.weightGrams),
      inStock: v.inStock,
    })) || []
  );

  const [customOptions, setCustomOptions] = useState<CustomOptionDraft[]>(
    initialProduct?.customOptions.map((o) => ({
      id: o.id,
      fieldKey: o.fieldKey,
      label: o.label,
      fieldType: o.fieldType,
      required: o.required,
      placeholder: o.placeholder,
      helpText: o.helpText,
      maxLength: o.maxLength ? String(o.maxLength) : "",
      priceDeltaRupees: String(o.priceDeltaPaise / 100),
      choices: o.choices.map((ch) => ({
        label: ch.label,
        value: ch.value,
        priceDeltaRupees: ch.priceDeltaPaise
          ? String(ch.priceDeltaPaise / 100)
          : "0",
        hex: ch.hex || "",
      })),
    })) || []
  );

  const [saving, setSaving] = useState(false);

  const toggleColor = (id: string) => {
    setSelectedColorIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const addImage = (url: string) => {
    if (!url) return;
    setImages((prev) => [...prev, { url, alt: name, colorId: "" }]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: categoryId || null,
        name,
        slug: slug || undefined,
        shortDescription,
        description,
        basePricePaise: Math.round((Number(basePriceRupees) || 0) * 100),
        compareAtPricePaise: compareAtRupees
          ? Math.round(Number(compareAtRupees) * 100)
          : null,
        sku,
        leadTimeDays: Number(leadTimeDays) || 3,
        weightGrams: Number(weightGrams) || 150,
        isCustomizable,
        show3dPreview,
        isCultural,
        culturalTradition,
        previewPreset,
        featured,
        active,
        seoTitle,
        seoDescription,
        instagramPostUrl,
        instagramMediaId,
        metaCatalogItemId,
        colorIds: selectedColorIds,
        images: images
          .filter((i) => i.url.trim())
          .map((i, idx) => ({
            url: i.url.trim(),
            alt: i.alt.trim() || name,
            colorId: i.colorId || null,
            sortOrder: idx,
          })),
        variants: variants.map((v, idx) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          priceDeltaPaise: Math.round((Number(v.priceDeltaRupees) || 0) * 100),
          dimensionsMm: v.dimensionsMm,
          weightGrams: Number(v.weightGrams) || 150,
          inStock: v.inStock,
          sortOrder: idx,
        })),
        customOptions: customOptions.map((o, idx) => ({
          id: o.id,
          fieldKey: o.fieldKey || `option_${idx + 1}`,
          label: o.label,
          fieldType: o.fieldType,
          required: o.required,
          placeholder: o.placeholder,
          helpText: o.helpText,
          maxLength: o.maxLength ? Number(o.maxLength) : null,
          priceDeltaPaise: Math.round((Number(o.priceDeltaRupees) || 0) * 100),
          choices: o.choices
            .filter((ch) => ch.label.trim() && ch.value.trim())
            .map((ch) => ({
              label: ch.label.trim(),
              value: ch.value.trim(),
              priceDeltaPaise: Math.round(
                (Number(ch.priceDeltaRupees) || 0) * 100
              ),
              hex: ch.hex.trim() || undefined,
            })),
          sortOrder: idx,
        })),
      };

      const url = isEditing
        ? `/api/admin/products/${initialProduct!.id}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Save failed",
          description: data.error || "Check product fields.",
        });
        return;
      }

      sileo.success({
        title: isEditing ? "Product updated" : "Product created",
        description: `${name} saved to catalog.`,
      });
      router.push("/admin/products");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialProduct) return;
    const res = await fetch(`/api/admin/products/${initialProduct.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      sileo.success({ title: "Product deleted" });
      router.push("/admin/products");
      router.refresh();
    } else {
      sileo.error({ title: "Delete failed" });
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          {isEditing ? `Edit: ${initialProduct!.name}` : "Create custom 3D product"}
        </h1>
        <div className="flex items-center gap-3">
          {isEditing && (
            <HoldConfirmButton
              onConfirm={handleDelete}
              label="Hold to delete product"
            />
          )}
          <Button type="submit" variant="accent" loading={saving}>
            {isEditing ? "Save changes" : "Publish product"}
          </Button>
        </div>
      </div>

      {/* 1. Core Identity & Pricing */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
          Product details &amp; pricing
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Product name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dual-Layer Custom Desk Nameplate"
          />
          <Input
            label="URL slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="auto-generated-from-name"
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Select
            label="Category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Input
            label="Base price (INR)"
            type="number"
            step="0.01"
            required
            value={basePriceRupees}
            onChange={(e) => setBasePriceRupees(e.target.value)}
            className="font-mono"
          />

          <Input
            label="Compare-at price"
            type="number"
            step="0.01"
            value={compareAtRupees}
            onChange={(e) => setCompareAtRupees(e.target.value)}
            className="font-mono"
          />

          <Input
            label="SKU"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="3D Live Preview preset"
            value={previewPreset}
            onChange={(e) =>
              setPreviewPreset(e.target.value as typeof previewPreset)
            }
          >
            <option value="nameplate">Desk Nameplate</option>
            <option value="keychain">Keychain Tag</option>
            <option value="stand">Headphone / Controller Stand</option>
            <option value="lamp">Lithophane Lamp</option>
            <option value="planter">Architectural Planter</option>
            <option value="general">General Custom Plaque</option>
          </Select>

          <Input
            label="Default weight (grams)"
            type="number"
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value)}
            className="font-mono"
          />

          <Input
            label="Print lead time (days)"
            type="number"
            value={leadTimeDays}
            onChange={(e) => setLeadTimeDays(e.target.value)}
            className="font-mono"
          />
        </div>

        <Input
          label="Short summary"
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
        />

        <Textarea
          label="Full product description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
          <Switch
            checked={isCustomizable}
            onChange={setIsCustomizable}
            label="Customizable options"
          />
          <Switch
            checked={show3dPreview}
            onChange={setShow3dPreview}
            label="Show interactive 3D preview"
          />
          <Switch
            checked={isCultural}
            onChange={setIsCultural}
            label="Feature in Cultural tab"
          />
          <Switch
            checked={featured}
            onChange={setFeatured}
            label="Feature on homepage"
          />
          <Switch
            checked={active}
            onChange={setActive}
            label="Published in storefront"
          />
        </div>

        {isCultural && (
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Cultural / Religious tradition tag"
              value={culturalTradition}
              onChange={(e) => setCulturalTradition(e.target.value)}
            >
              <option value="">Auto-detect or General Heritage</option>
              {culturalTraditions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        )}
      </section>

      {/* 2. Product Images (R2 / Local) */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
          Product images (Cloudflare R2 / studio storage)
        </h2>

        <MediaUploader
          endpoint="/api/admin/media"
          folder="products"
          value=""
          onChange={addImage}
          label="Add product photo"
        />

        {images.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3 flex flex-col gap-2"
              >
                <img
                  src={img.url}
                  alt={img.alt || name}
                  className="w-full h-36 object-cover rounded-[var(--radius-sm)] border border-[var(--border)]"
                />
                <Select
                  label="Link to filament color (optional)"
                  value={img.colorId}
                  onChange={(e) => {
                    const next = [...images];
                    next[idx] = { ...next[idx], colorId: e.target.value };
                    setImages(next);
                  }}
                >
                  <option value="">All colors</option>
                  {colors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setImages((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <IconTrash size={14} />
                  Remove photo
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Filament Colors */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
          Available filament colors
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {colors.map((c) => {
            const selected = selectedColorIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleColor(c.id)}
                className={`btn-press min-h-[40px] px-3 rounded-[var(--radius-md)] border inline-flex items-center gap-2 text-sm cursor-pointer ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/50 font-medium"
                    : "border-[var(--border)] bg-[var(--bg)]"
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-black/20"
                  style={{ backgroundColor: c.hex }}
                />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Variants */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            Size &amp; configuration variants
          </h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              setVariants((prev) => [
                ...prev,
                {
                  name: "",
                  sku: "",
                  priceDeltaRupees: "0",
                  dimensionsMm: "",
                  weightGrams: "150",
                  inStock: true,
                },
              ])
            }
          >
            <IconPlus size={15} />
            Add variant
          </Button>
        </div>

        {variants.map((v, idx) => (
          <div
            key={idx}
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <Input
              label="Variant name"
              required
              value={v.name}
              onChange={(e) => {
                const next = [...variants];
                next[idx].name = e.target.value;
                setVariants(next);
              }}
              placeholder="Large (280 × 70 mm)"
            />
            <Input
              label="Extra price (INR)"
              type="number"
              value={v.priceDeltaRupees}
              onChange={(e) => {
                const next = [...variants];
                next[idx].priceDeltaRupees = e.target.value;
                setVariants(next);
              }}
              className="font-mono"
            />
            <Input
              label="Dimensions"
              value={v.dimensionsMm}
              onChange={(e) => {
                const next = [...variants];
                next[idx].dimensionsMm = e.target.value;
                setVariants(next);
              }}
              placeholder="220 × 55 × 32 mm"
            />
            <Input
              label="Weight (g)"
              type="number"
              value={v.weightGrams}
              onChange={(e) => {
                const next = [...variants];
                next[idx].weightGrams = e.target.value;
                setVariants(next);
              }}
              className="font-mono"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setVariants((prev) => prev.filter((_, i) => i !== idx))
              }
            >
              <IconTrash size={15} />
              Remove
            </Button>
          </div>
        ))}
      </section>

      {/* 5. Dynamic Customization Option Builder */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Customer customization fields
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Define any custom text, font selector, secondary color swatch, checkbox, or reference file upload field for this product.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              setCustomOptions((prev) => [
                ...prev,
                {
                  fieldKey: `custom_field_${prev.length + 1}`,
                  label: "Custom Name",
                  fieldType: "text",
                  required: false,
                  placeholder: "",
                  helpText: "",
                  maxLength: "24",
                  priceDeltaRupees: "0",
                  choices: [],
                },
              ])
            }
          >
            <IconPlus size={15} />
            Add custom field
          </Button>
        </div>

        <div className="space-y-4">
          {customOptions.map((opt, idx) => {
            const needsChoices = [
              "select",
              "radio",
              "color_picker",
              "font_picker",
            ].includes(opt.fieldType);

            return (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Input
                    label="Field label"
                    required
                    value={opt.label}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].label = e.target.value;
                      setCustomOptions(next);
                    }}
                  />
                  <Input
                    label="Field key"
                    required
                    value={opt.fieldKey}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].fieldKey = e.target.value;
                      setCustomOptions(next);
                    }}
                    className="font-mono"
                  />
                  <Select
                    label="Field type"
                    value={opt.fieldType}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].fieldType = e.target.value as CustomOptionDraft["fieldType"];
                      setCustomOptions(next);
                    }}
                  >
                    <option value="text">Single-line text</option>
                    <option value="textarea">Multi-line text</option>
                    <option value="font_picker">Font selector</option>
                    <option value="color_picker">Accent color swatches</option>
                    <option value="select">Dropdown select</option>
                    <option value="radio">Radio buttons</option>
                    <option value="checkbox">Checkbox add-on</option>
                    <option value="number">Number</option>
                    <option value="file_upload">Customer file upload</option>
                  </Select>
                  <Input
                    label="Price surcharge (INR)"
                    type="number"
                    value={opt.priceDeltaRupees}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].priceDeltaRupees = e.target.value;
                      setCustomOptions(next);
                    }}
                    className="font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <Input
                    label="Placeholder"
                    value={opt.placeholder}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].placeholder = e.target.value;
                      setCustomOptions(next);
                    }}
                  />
                  <Input
                    label="Help text"
                    value={opt.helpText}
                    onChange={(e) => {
                      const next = [...customOptions];
                      next[idx].helpText = e.target.value;
                      setCustomOptions(next);
                    }}
                  />
                  <div className="flex items-center justify-between gap-3 pt-4">
                    <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opt.required}
                        onChange={(e) => {
                          const next = [...customOptions];
                          next[idx].required = e.target.checked;
                          setCustomOptions(next);
                        }}
                        className="w-4 h-4 accent-[var(--accent)]"
                      />
                      <span>Required</span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setCustomOptions((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <IconTrash size={14} />
                      Remove
                    </Button>
                  </div>
                </div>

                {needsChoices && (
                  <div className="pt-3 border-t border-[var(--border)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--ink-muted)]">
                        Selectable choices
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const next = [...customOptions];
                          next[idx].choices = [
                            ...next[idx].choices,
                            {
                              label: "Option",
                              value: `opt_${next[idx].choices.length + 1}`,
                              priceDeltaRupees: "0",
                              hex: opt.fieldType === "color_picker" ? "#D94E1F" : "",
                            },
                          ];
                          setCustomOptions(next);
                        }}
                      >
                        <IconPlus size={13} />
                        Add choice
                      </Button>
                    </div>

                    {opt.choices.map((ch, cIdx) => (
                      <div
                        key={cIdx}
                        className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={ch.label}
                          onChange={(e) => {
                            const next = [...customOptions];
                            next[idx].choices[cIdx].label = e.target.value;
                            setCustomOptions(next);
                          }}
                          placeholder="Label"
                          className="min-h-[38px] px-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-sm"
                        />
                        <input
                          type="text"
                          value={ch.value}
                          onChange={(e) => {
                            const next = [...customOptions];
                            next[idx].choices[cIdx].value = e.target.value;
                            setCustomOptions(next);
                          }}
                          placeholder="Value"
                          className="min-h-[38px] px-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-mono"
                        />
                        <input
                          type="number"
                          value={ch.priceDeltaRupees}
                          onChange={(e) => {
                            const next = [...customOptions];
                            next[idx].choices[cIdx].priceDeltaRupees =
                              e.target.value;
                            setCustomOptions(next);
                          }}
                          placeholder="+INR"
                          className="min-h-[38px] px-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-mono"
                        />
                        <input
                          type="text"
                          value={ch.hex}
                          onChange={(e) => {
                            const next = [...customOptions];
                            next[idx].choices[cIdx].hex = e.target.value;
                            setCustomOptions(next);
                          }}
                          placeholder="#HEX (optional)"
                          className="min-h-[38px] px-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...customOptions];
                            next[idx].choices = next[idx].choices.filter(
                              (_, i) => i !== cIdx
                            );
                            setCustomOptions(next);
                          }}
                          className="text-xs text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Instagram Post Tagging & Meta Commerce */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Instagram post tagging &amp; Meta Commerce
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Tag this product to its Instagram post or reel link so visitors can open the finished print video directly.
            </p>
          </div>
          {initialProduct?.id && (
            <Link
              href={`/admin/meta?productId=${encodeURIComponent(initialProduct.id)}`}
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Publish or auto-tag in Meta &amp; Instagram &rarr;
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Tagged Instagram Post / Reel URL"
            value={instagramPostUrl}
            onChange={(e) => setInstagramPostUrl(e.target.value)}
            placeholder="https://www.instagram.com/p/..."
          />
          <Input
            label="Instagram Media ID (auto-filled when published)"
            value={instagramMediaId}
            onChange={(e) => setInstagramMediaId(e.target.value)}
            placeholder="179..."
            className="font-mono"
          />
        </div>

        <Input
          label="Meta Commerce Catalog Retailer ID"
          value={metaCatalogItemId}
          onChange={(e) => setMetaCatalogItemId(e.target.value)}
          placeholder="Defaults to SKU when synced to Meta Catalog"
          className="font-mono"
        />
      </section>

      {/* 7. SEO Overrides */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
          SEO metadata overrides
        </h2>
        <Input
          label="Custom SEO title"
          value={seoTitle}
          onChange={(e) => setSeoTitle(e.target.value)}
        />
        <Textarea
          label="Custom meta description"
          rows={2}
          value={seoDescription}
          onChange={(e) => setSeoDescription(e.target.value)}
        />
      </section>
    </form>
  );
}
