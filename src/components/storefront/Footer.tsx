import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { SiteConfig } from "@/lib/settings";

export function Footer({ config }: { config: SiteConfig }) {
  const { brand, contact } = config;
  const addressParts = [
    contact.addressLine,
    contact.city,
    contact.state,
    contact.pincode,
    contact.country,
  ].filter(Boolean);

  return (
    <footer className="mt-12 w-full bg-[var(--surface-dark)] text-[var(--ink-on-dark)] border-t border-white/10">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
        <div className="md:col-span-5 flex flex-col gap-4 min-w-0">
          <BrandLogo
            businessName={brand.businessName}
            logoUrl={brand.logoUrl}
            logoDarkUrl={brand.logoDarkUrl}
            dark
          />
          <p className="font-script text-2xl text-[#F7A36A] max-w-md leading-snug">
            {brand.tagline}
          </p>
          {addressParts.length > 0 && (
            <p className="text-sm text-[var(--ink-on-dark-muted)]">
              {addressParts.join(", ")}
            </p>
          )}
          {contact.gstNumber && (
            <p className="text-xs font-mono text-[var(--ink-on-dark-muted)]">
              GSTIN: {contact.gstNumber}
            </p>
          )}
        </div>

        <div className="md:col-span-3 flex flex-col gap-1.5 text-sm">
          <div className="font-display font-semibold text-white mb-1">
            Quick Links
          </div>
          <Link href="/products" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Shop All Items
          </Link>
          <Link href="/cultural" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Cultural Collection
          </Link>
          <Link href="/custom-order" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Request Custom Print
          </Link>
          <Link href="/track-order" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Track Order
          </Link>
          <Link href="/contact" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Contact &amp; Hours
          </Link>
          <Link href="/admin" className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white">
            Admin Panel
          </Link>
        </div>

        <div className="md:col-span-4 flex flex-col gap-1.5 text-sm">
          <div className="font-display font-semibold text-white mb-1">
            Direct Contact &amp; Social
          </div>
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white break-all"
            >
              {contact.email}
            </a>
          )}
          {contact.phone && (
            <a
              href={`tel:${contact.phone.replace(/\s+/g, "")}`}
              className="py-1 inline-flex items-center font-mono text-[var(--ink-on-dark-muted)] hover:text-white"
            >
              {contact.phone}
            </a>
          )}
          {contact.whatsappNumber && (
            <a
              href={`https://wa.me/${contact.whatsappNumber.replace(/[^\d]/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 inline-flex items-center text-[var(--accent-on-dark)] hover:underline font-medium"
            >
              Message on WhatsApp
            </a>
          )}
          <div className="pt-2 text-xs text-[var(--ink-on-dark-muted)] space-y-1">
            {contact.hoursWeekday && <div>{contact.hoursWeekday}</div>}
            {contact.hoursWeekend && <div>{contact.hoursWeekend}</div>}
          </div>
          {(contact.instagramHandles?.length > 0 ||
            contact.instagramUrl ||
            contact.youtubeUrl) && (
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              {contact.instagramHandles?.length > 0
                ? contact.instagramHandles.map((handle) => {
                    const clean = handle.replace(/^@/, "");
                    return (
                      <a
                        key={clean}
                        href={`https://instagram.com/${clean}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1 inline-flex items-center text-[var(--ink-on-dark-muted)] hover:text-white underline"
                      >
                        @{clean}
                      </a>
                    );
                  })
                : contact.instagramUrl && (
                    <a
                      href={contact.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--ink-on-dark-muted)] hover:text-white underline"
                    >
                      Instagram
                    </a>
                  )}
              {contact.youtubeUrl && (
                <a
                  href={contact.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--ink-on-dark-muted)] hover:text-white underline"
                >
                  YouTube
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/10 w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--ink-on-dark-muted)]">
        <span>
          &copy; {new Date().getFullYear()} {brand.businessName}. All rights reserved.
        </span>
        <span>
          Development partner:{" "}
          <strong className="text-white font-medium">
            {brand.developedBy || "RapidShift Labs"}
          </strong>
        </span>
      </div>
    </footer>
  );
}
