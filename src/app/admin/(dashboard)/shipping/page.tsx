import React, { Suspense } from "react";
import { ShippingManagerClient } from "@/components/admin/ShippingManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminShippingData } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function ShippingDataLoader() {
  const { methods, pincodes } = await getAdminShippingData();
  return (
    <ShippingManagerClient
      initialMethods={methods}
      initialPincodes={pincodes}
    />
  );
}

export default function AdminShippingPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Shipping &amp; PIN codes
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Control courier rates, free-shipping thresholds, studio pickup, and PIN code coverage.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={6} />}>
        <ShippingDataLoader />
      </Suspense>
    </div>
  );
}
