import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CheckoutClient } from "@/components/storefront/CheckoutClient";
import { FormCardSkeleton } from "@/components/ui/Skeletons";
import { getActiveBanners, getPublicCheckoutCoupons } from "@/lib/promotions";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout & Map Pin Delivery",
  robots: { index: false, follow: false },
};

async function CheckoutSection({ config }: { config: SiteConfig }) {
  const [checkoutBanners, offers] = await Promise.all([
    getActiveBanners("checkout_notice"),
    getPublicCheckoutCoupons(),
  ]);

  return (
    <CheckoutClient
      config={config}
      checkoutBanners={checkoutBanners}
      initialOffers={offers}
    />
  );
}

export default async function CheckoutPage() {
  const config = await getSiteConfig();

  return (
    <section className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-12">
      <div className="mb-8">
        <h1 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)]">
          Checkout &amp; delivery pin
        </h1>
        <p className="mt-2 text-base text-[var(--ink-muted)]">
          Pin your doorstep coordinates, verify your PIN code, and choose a dispatch method.
        </p>
      </div>

      <Suspense fallback={<FormCardSkeleton />}>
        <CheckoutSection config={config} />
      </Suspense>
    </section>
  );
}
