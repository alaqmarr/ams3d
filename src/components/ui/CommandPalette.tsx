"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight, IconSearch } from "./Icons";

const ADMIN_COMMANDS = [
  { label: "Dashboard Overview", href: "/admin", section: "Operations" },
  { label: "Orders & Dispatch Queue", href: "/admin/orders", section: "Operations" },
  { label: "Custom Print Inquiries", href: "/admin/inquiries", section: "Operations" },
  { label: "All Products & Customizers", href: "/admin/products", section: "Catalog" },
  { label: "Add New 3D Product", href: "/admin/products/new", section: "Catalog" },
  { label: "Categories", href: "/admin/categories", section: "Catalog" },
  { label: "Filament Colors & Finishes", href: "/admin/colors", section: "Catalog" },
  { label: "Announcement Banners & Coupons", href: "/admin/promotions", section: "Promotions" },
  { label: "Shipping Methods & Pin Codes", href: "/admin/shipping", section: "Logistics" },
  { label: "Media Library (R2 / Local)", href: "/admin/media", section: "Assets" },
  { label: "Site Settings, Contact & R2 Keys", href: "/admin/settings", section: "System" },
  { label: "View Live Storefront", href: "/", section: "Public" },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) return null;

  const filtered = ADMIN_COMMANDS.filter(
    (c) =>
      c.label.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.section.toLowerCase().includes(query.trim().toLowerCase())
  );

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
        <div className="flex items-center gap-2.5 px-4 border-b border-[var(--border)]">
          <IconSearch size={18} className="text-[var(--ink-muted)] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to admin screen…"
            className="w-full min-h-[48px] bg-transparent text-base text-[var(--ink)] outline-none"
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
            filtered.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                  router.push(item.href);
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)] cursor-pointer"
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
