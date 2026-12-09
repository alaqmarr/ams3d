import React from "react";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CustomOrderClient } from "@/components/storefront/CustomOrderClient";
import { getActiveColors } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Request a Custom 3D Print",
  description:
    "Upload STL, 3MF, logo artwork, or submit a custom batch 3D printing quote request.",
};

export default async function CustomOrderPage() {
  const [config, colors] = await Promise.all([
    getSiteConfig(),
    getActiveColors(),
  ]);

  return (
    <StorefrontShell config={config}>
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="mb-8 hero-enter">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Request a custom 3D print
          </h1>
          <p className="mt-2.5 text-base text-[var(--ink-muted)] max-w-[65ch]">
            Need a custom logo embossed, a prototype bracket, or 50 personalized nameplates for your team? Share your specs below.
          </p>
        </div>

        <CustomOrderClient
          colors={colors}
          contact={config.contact}
          businessName={config.brand.businessName}
        />
      </section>
    </StorefrontShell>
  );
}
