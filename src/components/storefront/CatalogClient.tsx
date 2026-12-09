"use client";

import React, { useMemo, useState } from "react";
import { ProductCard } from "./ProductCard";
import { StaggerItem } from "@/components/ui/MotionPrimitives";
import { EmptyState } from "@/components/ui/Primitives";
import { IconCube, IconSearch } from "@/components/ui/Icons";
import type { HydratedProduct } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

export function CatalogClient({
  products,
  categories,
  currencySymbol,
  initialCategory = "",
  initialQuery = "",
  contact,
  businessName = "AMS 3D Printing",
}: {
  products: HydratedProduct[];
  categories: Array<{ id: string; name: string; slug: string }>;
  currencySymbol: string;
  initialCategory?: string;
  initialQuery?: string;
  contact?: SiteConfig["contact"];
  businessName?: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [search, setSearch] = useState(initialQuery);
  const [onlyCustomizable, setOnlyCustomizable] = useState(false);
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc">(
    "featured"
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory && p.categorySlug !== selectedCategory) return false;
      if (onlyCustomizable && !p.isCustomizable) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.shortDescription.toLowerCase().includes(q) &&
        !p.categoryName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.basePricePaise - b.basePricePaise);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.basePricePaise - a.basePricePaise);
    }
    return list;
  }, [products, selectedCategory, search, onlyCustomizable, sortBy]);

  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 flex flex-col gap-8 lg:gap-10">
      {/* Spacious Architectural Controls Card */}
      <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] flex flex-col gap-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-lg">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search nameplates, stands, cultural editions…"
              aria-label="Search custom 3D catalog"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-base text-[var(--ink)]"
            />
            <IconSearch
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--ink)] cursor-pointer select-none min-h-[42px] px-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)]">
              <input
                type="checkbox"
                checked={onlyCustomizable}
                onChange={(e) => setOnlyCustomizable(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)]"
              />
              <span>Customizable only</span>
            </label>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "featured" | "price_asc" | "price_desc"
                )
              }
              aria-label="Sort products"
              className="min-h-[42px] px-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)]"
            >
              <option value="featured">Featured first</option>
              <option value="price_asc">Price: Low to high</option>
              <option value="price_desc">Price: High to low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`btn-press min-h-[38px] px-4 text-sm font-medium rounded-[var(--radius-md)] border cursor-pointer ${
              selectedCategory === ""
                ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--border-strong)]"
            }`}
          >
            All prints ({products.length})
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`btn-press min-h-[38px] px-4 text-sm font-medium rounded-[var(--radius-md)] border cursor-pointer ${
                  active
                    ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                    : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--border-strong)]"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Spacious 4-Column Product Grid */}
      {filtered.length === 0 ? (
        <div className="py-8">
          <EmptyState
            icon={<IconCube size={22} />}
            title="No matching prints found"
            description="Try clearing your search or category filter, or submit a custom 3D request."
          />
        </div>
      ) : (
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
          {filtered.map((product, idx) => (
            <StaggerItem key={product.id} index={idx}>
              <ProductCard
                product={product}
                currencySymbol={currencySymbol}
                contact={contact}
                businessName={businessName}
              />
            </StaggerItem>
          ))}
        </div>
      )}
    </div>
  );
}
