import React, { Suspense } from "react";
import { CategoriesManagerClient } from "@/components/admin/CategoriesManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminCategoriesList } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function CategoriesDataLoader() {
  const categories = await getAdminCategoriesList();
  return <CategoriesManagerClient initialCategories={categories} />;
}

export default function AdminCategoriesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Categories
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Organize storefront tabs or select multiple categories to show, hide, or delete them.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={5} />}>
        <CategoriesDataLoader />
      </Suspense>
    </div>
  );
}
