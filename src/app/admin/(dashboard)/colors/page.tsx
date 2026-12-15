import React, { Suspense } from "react";
import { ColorsManagerClient } from "@/components/admin/ColorsManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminColorsList } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function ColorsDataLoader() {
  const colors = await getAdminColorsList();
  return <ColorsManagerClient initialColors={colors} />;
}

export default function AdminColorsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Filament colors
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Changes here update storefront swatches and the 3D builder right away.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={6} />}>
        <ColorsDataLoader />
      </Suspense>
    </div>
  );
}
