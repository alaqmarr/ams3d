"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowRight,
  IconClose,
  IconSearch,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { SiteConfig } from "@/lib/settings";

interface SearchProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  categoryName: string;
  culturalTradition: string;
  basePricePaise: number;
  compareAtPricePaise: number | null;
  images?: Array<{ url: string; alt: string }>;
}

const QUICK_LINKS = [
  { label: "Shop All Items", href: "/products", hint: "Full catalog" },
  { label: "Cultural Collection", href: "/cultural", hint: "All faiths & gifts" },
  { label: "Request Custom Order", href: "/custom-order", hint: "Upload 3D file or logo" },
  { label: "Track Order", href: "/track-order", hint: "Live status" },
];

export function SearchOverlay({
  open,
  onClose,
  onOpen,
  currencySymbol = "₹",
  contact,
  businessName = "AMS 3D Printing",
}: {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  currencySymbol?: string;
  contact?: SiteConfig["contact"];
  businessName?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<SearchProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
    if (loaded) {
      return () => window.clearTimeout(focusTimer);
    }
    let cancelled = false;
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : { products: [] }))
      .then((d) => {
        if (cancelled) return;
        setProducts(d.products || []);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(focusTimer);
    };
  }, [open, loaded]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      const inInput =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable;

      if (e.key === "/" && !inInput && !e.metaKey && !e.ctrlKey && !open) {
        e.preventDefault();
        onOpen();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
        else onOpen();
        return;
      }
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, onOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter((p) => {
        const hay = `${p.name} ${p.categoryName} ${p.shortDescription} ${p.sku} ${p.culturalTradition}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [products, query]);

  const handleClose = () => {
    setQuery("");
    setHighlightIdx(0);
    onClose();
  };

  const navigateTo = (href: string) => {
    handleClose();
    router.push(href);
  };

  if (!open) return null;

  const trimmed = query.trim();
  const safeHighlight = Math.min(highlightIdx, Math.max(0, matches.length - 1));

  const customWaUrl = buildWhatsAppUrl(
    contact,
    buildGeneralEnquiryMessage(
      businessName,
      trimmed ? `custom 3D print for "${trimmed}"` : "a custom 3D print"
    )
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[14vh] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search store"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-2xl rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-lg)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 border-b border-[var(--border)]">
          <IconSearch size={18} className="text-[var(--ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && matches.length > 0) {
                e.preventDefault();
                setHighlightIdx((i) => (i + 1) % matches.length);
              } else if (e.key === "ArrowUp" && matches.length > 0) {
                e.preventDefault();
                setHighlightIdx((i) => (i - 1 + matches.length) % matches.length);
              } else if (e.key === "Enter" && matches[safeHighlight]) {
                e.preventDefault();
                navigateTo(`/products/${matches[safeHighlight].slug}`);
              }
            }}
            placeholder="Search nameplates, keychains, calligraphy plaques, lamps..."
            aria-label="Search products"
            className="w-full min-h-[52px] bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/70"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close search"
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] cursor-pointer"
          >
            <IconClose size={17} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto scroll-contain divide-y divide-[var(--border)]">
          {!loaded ? (
            <div className="p-4 space-y-2.5">
              <div className="h-12 rounded-[var(--radius-sm)] skeleton" />
              <div className="h-12 rounded-[var(--radius-sm)] skeleton" />
              <div className="h-12 rounded-[var(--radius-sm)] skeleton" />
            </div>
          ) : matches.length === 0 ? (
            <div className="p-7 text-center space-y-3">
              <div className="text-sm font-medium text-[var(--ink)]">
                No items matched &ldquo;{trimmed}&rdquo;
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                We print custom ideas too. Message us directly on WhatsApp or explore the main categories below.
              </p>
              <a
                href={customWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleClose}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold"
              >
                <IconWhatsApp size={15} />
                <span>Ask for &ldquo;{trimmed}&rdquo; on WhatsApp</span>
              </a>
            </div>
          ) : (
            <div>
              <div className="px-4 py-2 text-[11px] font-mono uppercase tracking-wide text-[var(--ink-muted)] bg-[var(--bg)]">
                {trimmed ? `Matching items (${matches.length})` : "Popular items"}
              </div>
              <div className="divide-y divide-[var(--border)]">
                {matches.map((p, idx) => {
                  const active = idx === safeHighlight;
                  const img = p.images?.[0]?.url;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => navigateTo(`/products/${p.slug}`)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                        active ? "bg-[var(--surface-subtle)]" : "hover:bg-[var(--bg)]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {img ? (
                          <img
                            src={img}
                            alt={p.name}
                            className="w-11 h-11 rounded-[var(--radius-sm)] object-cover border border-[var(--border)] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-[var(--radius-sm)] bg-[var(--surface-subtle)] border border-[var(--border)] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-display font-semibold text-sm text-[var(--ink)] truncate">
                            {p.name}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)] truncate">
                            {p.categoryName} · {p.sku}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-semibold text-sm text-[var(--ink)] tabular-nums">
                          {formatMoney(p.basePricePaise, currencySymbol)}
                        </span>
                        <IconArrowRight size={14} className="text-[var(--ink-muted)]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-3 bg-[var(--bg)] grid grid-cols-2 sm:grid-cols-4 gap-2">
            {QUICK_LINKS.map((ql) => (
              <button
                key={ql.href}
                type="button"
                onClick={() => navigateTo(ql.href)}
                className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] text-left cursor-pointer"
              >
                <div className="text-xs font-semibold text-[var(--ink)] truncate">
                  {ql.label}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  {ql.hint}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
