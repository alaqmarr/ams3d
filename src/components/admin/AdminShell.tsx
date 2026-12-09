"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { Drawer } from "@/components/ui/Drawer";
import {
  IconBarChart,
  IconCube,
  IconExternalLink,
  IconGlobe,
  IconInstagram,
  IconLayers,
  IconMenu,
  IconPackage,
  IconSettings,
  IconSpark,
  IconTag,
  IconTruck,
  IconUpload,
} from "@/components/ui/Icons";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: IconSpark },
  { href: "/admin/analytics", label: "Analytics", icon: IconBarChart },
  { href: "/admin/orders", label: "Orders & Map Pins", icon: IconPackage },
  { href: "/admin/products", label: "Products & Customizers", icon: IconCube },
  { href: "/admin/microsites", label: "Hero Domains", icon: IconGlobe },
  { href: "/admin/categories", label: "Categories", icon: IconLayers },
  { href: "/admin/colors", label: "Filament Colors", icon: IconLayers },
  { href: "/admin/promotions", label: "Banners & Coupons", icon: IconTag },
  { href: "/admin/shipping", label: "Shipping & PIN Codes", icon: IconTruck },
  { href: "/admin/inquiries", label: "Custom Requests", icon: IconSpark },
  { href: "/admin/meta", label: "Meta & Instagram", icon: IconInstagram },
  { href: "/admin/media", label: "Media Library", icon: IconUpload },
  { href: "/admin/settings", label: "Settings & R2 Keys", icon: IconSettings },
];

export function AdminShell({
  businessName,
  logoUrl,
  logoDarkUrl,
  adminName,
  adminEmail,
  children,
}: {
  businessName: string;
  logoUrl: string;
  logoDarkUrl?: string;
  adminName: string;
  adminEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderLinks = (onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="flex flex-col gap-1">
      {ADMIN_NAV.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname?.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`min-h-[42px] px-3 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-sm font-medium transition-colors duration-150 ${
              active
                ? "bg-[var(--surface-dark)] text-[var(--ink-on-dark)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon size={17} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh flex bg-[var(--bg)] text-[var(--ink)]">
      <CommandPalette />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-dvh">
        <div className="p-4 border-b border-[var(--border)]">
          <Link href="/admin" className="block">
            <BrandLogo
              businessName={businessName}
              logoUrl={logoUrl}
              logoDarkUrl={logoDarkUrl}
            />
          </Link>
          <div className="mt-2 text-xs text-[var(--ink-muted)] truncate">
            Admin Panel
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scroll-contain p-3">
          {renderLinks()}
        </div>

        <div className="p-3 border-t border-[var(--border)] space-y-2 bg-[var(--bg)]">
          <Link
            href="/"
            target="_blank"
            className="min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-between text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
          >
            <span>Open live storefront</span>
            <IconExternalLink size={14} />
          </Link>
          <div className="px-2 py-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--ink)] truncate">
                {adminName}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {adminEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/admin/login" })}
              className="text-xs font-medium text-[var(--danger)] hover:underline shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3">
          <Link href="/admin" className="min-w-0">
            <BrandLogo
              businessName={businessName}
              logoUrl={logoUrl}
              logoDarkUrl={logoDarkUrl}
            />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="text-xs font-medium px-2.5 py-1.5 rounded border border-[var(--border)]"
            >
              Store
            </Link>
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setMobileNavOpen(true)}
              className="min-w-[40px] min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--border)] flex items-center justify-center cursor-pointer"
            >
              <IconMenu size={18} />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          {children}
        </main>
      </div>

      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title={businessName}
        subtitle={`Signed in as ${adminName}`}
        footer={
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/admin/login" })}
            className="w-full min-h-[44px] rounded-[var(--radius-md)] border border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)] text-sm font-semibold cursor-pointer"
          >
            Sign out
          </button>
        }
      >
        {renderLinks(() => setMobileNavOpen(false))}
      </Drawer>
    </div>
  );
}
