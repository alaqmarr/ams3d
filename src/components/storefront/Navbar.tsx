"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Drawer } from "@/components/ui/Drawer";
import { IconCart, IconMenu, IconWhatsApp } from "@/components/ui/Icons";
import { ScrollProgressBar } from "@/components/ui/MotionPrimitives";
import { useCart } from "@/lib/cart-context";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { SiteConfig } from "@/lib/settings";

const NAV_LINKS = [
  { href: "/products", label: "Catalog" },
  { href: "/cultural", label: "Cultural" },
  { href: "/custom-order", label: "Custom Request" },
  { href: "/track-order", label: "Track Order" },
  { href: "/contact", label: "Studio" },
];

export function Navbar({ config }: { config: SiteConfig }) {
  const pathname = usePathname();
  const { totalCount, openCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const directWaUrl = buildWhatsAppUrl(
    config.contact,
    buildGeneralEnquiryMessage(
      config.brand.businessName,
      "custom 3D printing, personalized items, or a bulk quote"
    )
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md">
      {config.homepage.announcementBar && (
        <div className="w-full bg-[var(--surface-dark)] text-[var(--ink-on-dark)] text-xs sm:text-[13px] py-2 px-4 sm:px-6 lg:px-10">
          <div className="w-full flex items-center justify-between gap-4 truncate">
            <span className="truncate">{config.homepage.announcementBar}</span>
            <span className="hidden md:inline font-mono text-[11px] text-[var(--ink-on-dark-muted)] shrink-0">
              {config.contact.city}, {config.contact.pincode}
            </span>
          </div>
        </div>
      )}

      <div className="w-full px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] min-w-0 shrink-0"
        >
          <BrandLogo
            businessName={config.brand.businessName}
            logoUrl={config.brand.logoUrl}
            logoDarkUrl={config.brand.logoDarkUrl}
          />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 h-16"
        >
          {NAV_LINKS.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== "/" && pathname?.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative h-full px-0.5 inline-flex items-center text-[15px] font-medium transition-colors duration-150 ${
                  active
                    ? "text-[var(--ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span>{link.label}</span>
                {active && (
                  <motion.span
                    layoutId="navbar-active-link"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={directWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex btn-press min-h-[40px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-sm font-medium items-center gap-2"
          >
            <IconWhatsApp size={16} />
            <span>WhatsApp Desk</span>
          </a>

          <button
            type="button"
            onClick={openCart}
            aria-label={`Open build queue (${totalCount} items)`}
            className="btn-press relative min-h-[40px] min-w-[44px] px-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center justify-center gap-2 hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <IconCart size={17} />
            <motion.span
              key={totalCount}
              initial={{ scale: 1.18 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="text-sm font-mono font-semibold tabular-nums"
            >
              {totalCount}
            </motion.span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="md:hidden btn-press min-h-[40px] min-w-[40px] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center justify-center cursor-pointer"
          >
            <IconMenu size={19} />
          </button>
        </div>
      </div>

      <ScrollProgressBar />

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title={config.brand.businessName}
        subtitle={config.brand.tagline}
      >
        <div className="flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="min-h-[52px] px-1 flex items-center justify-between text-base font-medium text-[var(--ink)]"
            >
              <span>{link.label}</span>
              <span className="font-mono text-xs text-[var(--ink-muted)]">&rarr;</span>
            </Link>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={directWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="min-h-[48px] px-4 rounded-[var(--radius-md)] bg-[var(--wa)] text-white flex items-center justify-center gap-2 text-base font-medium"
          >
            <IconWhatsApp size={18} />
            <span>Direct WhatsApp Enquiry</span>
          </a>
          <Link
            href="/checkout"
            onClick={() => setMobileOpen(false)}
            className="min-h-[48px] px-4 rounded-[var(--radius-md)] bg-[var(--accent)] text-white flex items-center justify-center text-base font-medium"
          >
            Go to checkout ({totalCount})
          </Link>
        </div>
      </Drawer>
    </header>
  );
}
