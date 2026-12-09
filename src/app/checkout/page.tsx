import React from "react";
import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CheckoutClient } from "@/components/storefront/CheckoutClient";
import { getActiveBanners } from "@/lib/promotions";
import { getSiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout & Map Pin Delivery",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [config, checkoutBanners] = await Promise.all([
    getSiteConfig(),
    getActiveBanners("checkout_notice"),
  ]);

  return (
    <StorefrontShell config={config}>
      <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-12">
        <div className="mb-8">
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
            Checkout &amp; delivery pin
          </h1>
          <p className="mt-2 text-base text-[var(--ink-muted)]">
            Pin your doorstep coordinates, verify your PIN code, and choose a dispatch method.
          </p>
        </div>

        <CheckoutClient config={config} checkoutBanners={checkoutBanners} />
      </section>
    </StorefrontShell>
  );
}
