"use client";

import React, { useMemo, useState } from "react";
import { ProductCard } from "./ProductCard";
import { StaggerItem } from "@/components/ui/MotionPrimitives";
import { EmptyState } from "@/components/ui/Primitives";
import { IconCube, IconSearch, IconWhatsApp } from "@/components/ui/Icons";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedProduct } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

function matchesCulturalFilter(
  p: HydratedProduct,
  filterId: string,
  traditions: SiteConfig["cultural"]["traditions"]
): boolean {
  if (filterId === "all") return true;
  if (p.culturalTradition && p.culturalTradition === filterId) return true;
  const tradition = traditions.find((t) => t.id === filterId);
  if (!tradition || !tradition.keywords?.length) return false;
  const hay = `${p.name} ${p.slug} ${p.shortDescription} ${p.description} ${p.culturalTradition}`.toLowerCase();
  return tradition.keywords.some((kw) => hay.includes(kw.toLowerCase()));
}

export function CulturalCatalogClient({
  products,
  currencySymbol,
  contact,
  businessName,
  culturalConfig,
}: {
  products: HydratedProduct[];
  currencySymbol: string;
  contact: SiteConfig["contact"];
  businessName: string;
  culturalConfig: SiteConfig["cultural"];
}) {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filterTabs = useMemo(
    () => [
      { id: "all", label: "All Traditions", description: "" },
      ...(culturalConfig.traditions || []),
    ],
    [culturalConfig.traditions]
  );

  const activeTradition = filterTabs.find((t) => t.id === filter);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!matchesCulturalFilter(p, filter, culturalConfig.traditions || [])) {
        return false;
      }
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.shortDescription.toLowerCase().includes(q) &&
        !(p.culturalTradition || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, filter, search, culturalConfig.traditions]);

  const bulkWaUrl = buildWhatsAppUrl(
    contact,
    buildGeneralEnquiryMessage(
      businessName,
      culturalConfig.whatsappPrompt ||
        "custom cultural or faith items, calligraphy frames, family nameplates, or festive bulk gifts"
    )
  );

  return (
    <div
      id="cultural-grid"
      className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16 flex flex-col gap-8 lg:gap-10"
    >
      {/* Spacious Cultural Filter & Search Card */}
      <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] flex flex-col gap-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {filterTabs.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`btn-press min-h-[38px] px-4 text-sm font-medium rounded-[var(--radius-md)] border cursor-pointer ${
                    active
                      ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                      : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
            <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search faith, script, or plaque…"
                aria-label="Search cultural collection"
                className="w-full min-h-[40px] pl-9 pr-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
              <IconSearch
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
              />
            </div>

            <a
              href={bulkWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press min-h-[40px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
            >
              <IconWhatsApp size={16} />
              <span>WhatsApp Custom Request</span>
            </a>
          </div>
        </div>

        {activeTradition?.description && (
          <div className="text-xs text-[var(--ink-muted)] border-t border-[var(--border)] pt-3">
            <strong className="text-[var(--ink)]">{activeTradition.label}:</strong>{" "}
            {activeTradition.description}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="py-8 flex flex-col items-center gap-4">
          <EmptyState
            icon={<IconCube size={22} />}
            title={
              activeTradition && filter !== "all"
                ? `Custom ${activeTradition.label} pieces made to order`
                : "No matching items found"
            }
            description="Reset the filter above, or send a message on WhatsApp with your calligraphy, emblem, script, or family plaque design."
          />
          <a
            href={bulkWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-press min-h-[42px] px-5 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <IconWhatsApp size={17} />
            <span>Request Custom {activeTradition && filter !== "all" ? activeTradition.label : "Cultural"} Design</span>
          </a>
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
