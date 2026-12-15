import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomOrderClient } from "@/components/storefront/CustomOrderClient";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { Reveal } from "@/components/ui/MotionPrimitives";
import { FormCardSkeleton } from "@/components/ui/Skeletons";
import { getActiveColors } from "@/lib/catalog";
import { buildPageMetadata, resolveBaseUrl, toAbsoluteUrl } from "@/lib/seo";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return buildPageMetadata({
    config,
    title: "Contact & Location",
    description:
      "Reach AMS 3D Printing, view working hours, and check local pickup details.",
    path: "/contact",
    ogImagePath: "/contact/opengraph-image",
  });
}

async function ContactInquirySection({ config }: { config: SiteConfig }) {
  const colors = await getActiveColors();
  return (
    <CustomOrderClient
      colors={colors}
      contact={config.contact}
      businessName={config.brand.businessName}
    />
  );
}

export default async function ContactPage() {
  const config = await getSiteConfig();
  const { contact, brand } = config;
  const baseSiteUrl = resolveBaseUrl(config.seo.siteUrl);
  const contactJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${brand.businessName}`,
    url: toAbsoluteUrl(baseSiteUrl, "/contact"),
    mainEntity: {
      "@type": "LocalBusiness",
      name: brand.businessName,
      email: contact.email,
      telephone: contact.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: contact.addressLine,
        addressLocality: contact.city,
        addressRegion: contact.state,
        postalCode: contact.pincode,
        addressCountry: contact.country,
      },
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseSiteUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Contact",
        item: toAbsoluteUrl(baseSiteUrl, "/contact"),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="max-w-2xl mb-10 hero-enter">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Contact {brand.businessName}
          </h1>
          <p className="mt-2.5 text-base text-[var(--ink-muted)]">
            Reach {brand.businessName} in {contact.city} by email, phone, or WhatsApp, or check the map below for local pickup.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <Reveal className="lg:col-span-5 flex flex-col gap-6 min-w-0">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <h2 className="font-display font-semibold text-xl text-[var(--ink)]">
                Contact details
              </h2>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Email</div>
                  <a
                    href={`mailto:${contact.email}`}
                    className="font-medium text-[var(--ink)] hover:text-[var(--accent)] break-all"
                  >
                    {contact.email}
                  </a>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Phone</div>
                  <a
                    href={`tel:${contact.phone.replace(/\s+/g, "")}`}
                    className="font-mono font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                  >
                    {contact.phone}
                  </a>
                </div>
                {contact.whatsappNumber && (
                  <div>
                    <div className="text-xs text-[var(--ink-muted)]">WhatsApp</div>
                    <a
                      href={`https://wa.me/${contact.whatsappNumber.replace(/[^\d]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[var(--accent)] hover:underline"
                    >
                      Chat on WhatsApp
                    </a>
                  </div>
                )}
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Pickup &amp; workshop address</div>
                  <p className="text-[var(--ink)]">
                    {[
                      contact.addressLine,
                      contact.city,
                      contact.state,
                      contact.pincode,
                      contact.country,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Working hours</div>
                  <p className="text-[var(--ink)]">{contact.hoursWeekday}</p>
                  {contact.hoursWeekend && (
                    <p className="text-[var(--ink-muted)]">{contact.hoursWeekend}</p>
                  )}
                </div>
                {contact.instagramHandles?.length > 0 && (
                  <div>
                    <div className="text-xs text-[var(--ink-muted)]">Instagram</div>
                    <div className="flex flex-wrap gap-3 mt-1">
                      {contact.instagramHandles.map((handle) => {
                        const clean = handle.replace(/^@/, "");
                        return (
                          <a
                            key={clean}
                            href={`https://instagram.com/${clean}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[var(--ink)] hover:text-[var(--accent)] underline"
                          >
                            @{clean}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <MapPinPicker
              lat={contact.studioLat || 17.4399}
              lng={contact.studioLng || 78.4983}
              formattedAddress={[
                contact.addressLine,
                contact.city,
                contact.state,
                contact.pincode,
              ]
                .filter(Boolean)
                .join(", ")}
              readOnly
              heightClass="h-[260px]"
              title={`${brand.businessName} Location`}
            />
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7 min-w-0">
            <Suspense fallback={<FormCardSkeleton />}>
              <ContactInquirySection config={config} />
            </Suspense>
          </Reveal>
        </div>
      </section>
    </>
  );
}
