"use client";

import React, { useMemo, useState } from "react";
import { ProductCard } from "./ProductCard";
import { StaggerItem } from "@/components/ui/MotionPrimitives";
import { EmptyState } from "@/components/ui/Primitives";
import { IconCube, IconSearch, IconWhatsApp } from "@/components/ui/Icons";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedProduct } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

type CulturalFilter = "all" | "sacred" | "lighting" | "plaques" | "architecture";

const CULTURAL_FILTERS: Array<{ id: CulturalFilter; label: string }> = [
  { id: "all", label: "All Editions" },
  { id: "sacred", label: "Sacred & Mandir" },
  { id: "lighting", label: "Festive Lighting" },
  { id: "plaques", label: "Heritage Plaques" },
  { id: "architecture", label: "Temple Architecture" },
];

function matchesCulturalFilter(p: HydratedProduct, filter: CulturalFilter): boolean {
  if (filter === "all") return true;
  const hay = `${p.name} ${p.slug} ${p.shortDescription}`.toLowerCase();
  if (filter === "sacred") {
    return hay.includes("ganesha") || hay.includes("murti") || hay.includes("mandir");
  }
  if (filter === "lighting") {
    return hay.includes("diya") || hay.includes("lantern") || hay.includes("lamp");
  }
  if (filter === "plaques") {
    return hay.includes("plaque") || hay.includes("nameplate") || hay.includes("entrance");
  }
  if (filter === "architecture") {
    return hay.includes("temple") || hay.includes("shikhara") || hay.includes("model");
  }
  return true;
}

export function CulturalCatalogClient({
  products,
  currencySymbol,
  contact,
  businessName,
}: {
  products: HydratedProduct[];
  currencySymbol: string;
  contact: SiteConfig["contact"];
  businessName: string;
}) {
  const [filter, setFilter] = useState<CulturalFilter>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!matchesCulturalFilter(p, filter)) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.shortDescription.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, filter, search]);

  const bulkWaUrl = buildWhatsAppUrl(
    contact,
    buildGeneralEnquiryMessage(
      businessName,
      "custom Cultural editions, customized family entrance plaques, or festive Diwali / housewarming bulk gifting"
    )
  );

  return (
    <div
      id="cultural-grid"
      className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16 flex flex-col gap-8 lg:gap-10"
    >
      {/* Spacious Cultural Filter & Search Card */}
      <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {CULTURAL_FILTERS.map((f) => {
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[240px]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cultural pieces…"
              aria-label="Search cultural collection"
              className="w-full min-h-[40px] pl-9 pr-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)]"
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
            className="btn-press min-h-[40px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0"
          >
            <IconWhatsApp size={16} />
            <span>WhatsApp Custom Cultural Request</span>
          </a>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-8">
          <EmptyState
            icon={<IconCube size={22} />}
            title="No matching cultural editions"
            description="Reset the filter above, or message us on WhatsApp for a custom cultural or festive piece."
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
