import React, { Suspense } from "react";
import { PromotionsManagerClient } from "@/components/admin/PromotionsManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminPromotionsData } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function PromotionsDataLoader() {
  const { banners, coupons, categories, products } =
    await getAdminPromotionsData();
  return (
    <PromotionsManagerClient
      initialBanners={banners}
      initialCoupons={coupons}
      initialCategories={categories}
      initialProducts={products}
    />
  );
}

export default function AdminPromotionsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Announcement banners &amp; sale coupons
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Schedule top announcement strips, countdowns, first-N customer caps, per-user limits, and promo rules.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={6} />}>
        <PromotionsDataLoader />
      </Suspense>
    </div>
  );
}
