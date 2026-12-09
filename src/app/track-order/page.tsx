import React from "react";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { TrackOrderClient } from "@/components/storefront/TrackOrderClient";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Custom Order",
  description:
    "Check live 3D printing, quality inspection, and courier dispatch status for your order.",
};

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const [{ order = "" }, config] = await Promise.all([
    searchParams,
    getSiteConfig(),
  ]);

  return (
    <StorefrontShell config={config}>
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="mb-8 hero-enter">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Track your 3D print order
          </h1>
          <p className="mt-2 text-base text-[var(--ink-muted)]">
            Follow your build from slicing and extrusion to courier dispatch.
          </p>
        </div>

        <TrackOrderClient
          initialOrderNumber={order}
          currencySymbol={config.brand.currencySymbol}
        />
      </section>
    </StorefrontShell>
  );
}
