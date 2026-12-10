"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight, IconSearch } from "./Icons";

const ADMIN_COMMANDS = [
  { label: "Overview", href: "/admin", section: "Operations" },
  { label: "Inbuilt Analytics", href: "/admin/analytics", section: "Insights" },
  { label: "Orders & Map Pins", href: "/admin/orders", section: "Operations" },
  { label: "Custom Print Requests", href: "/admin/inquiries", section: "Operations" },
  { label: "Products & Customizers", href: "/admin/products", section: "Catalog" },
  { label: "Add New Product", href: "/admin/products/new", section: "Catalog" },
  { label: "Hero Product Domains", href: "/admin/microsites", section: "Domains" },
  { label: "Categories", href: "/admin/categories", section: "Catalog" },
  { label: "Filament Colors", href: "/admin/colors", section: "Catalog" },
  { label: "Banners & Coupons", href: "/admin/promotions", section: "Promotions" },
  { label: "Shipping & PIN Codes", href: "/admin/shipping", section: "Logistics" },
  { label: "Meta & Instagram Hub", href: "/admin/meta", section: "Marketing" },
  { label: "Media Library", href: "/admin/media", section: "Assets" },
  { label: "Settings & R2 Keys", href: "/admin/settings", section: "System" },
  { label: "Open Storefront", href: "/", section: "Public" },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        setActiveIdx(0);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ADMIN_COMMANDS;
    return ADMIN_COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.section.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  const safeIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick admin jump"
    >
      <div
        className="fixed inset-0 bg-black/45"
        onClick={() => setOpen(false)}
      />
      <div className="relative z-10 w-full max-w-lg rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-lg)] overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 border-b border-[var(--border)] focus-within:border-[var(--accent)] transition-colors">
          <IconSearch size={18} className="text-[var(--ink-muted)] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % filtered.length);
              } else if (e.key === "ArrowUp" && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
              } else if (e.key === "Enter" && filtered[safeIdx]) {
                e.preventDefault();
                go(filtered[safeIdx].href);
              }
            }}
            placeholder="Jump to admin screen..."
            className="input-bare w-full min-h-[48px] bg-transparent text-base text-[var(--ink)] outline-none"
          />
          <kbd className="text-xs font-mono text-[var(--ink-muted)] px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border)]">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-sm text-[var(--ink-muted)] text-center">
              No matching admin page.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === safeIdx;
              return (
                <button
                  key={item.href}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => go(item.href)}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer ${
                    selected ? "bg-[var(--surface-subtle)]" : "hover:bg-[var(--bg)]"
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--ink)]">
                      {item.label}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {item.section}
                    </div>
                  </div>
                  <IconArrowRight size={15} className="text-[var(--ink-muted)]" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
