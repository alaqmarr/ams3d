import React, { Suspense } from "react";
import { MicrositesManagerClient } from "@/components/admin/MicrositesManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminMicrositesData } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function MicrositesDataLoader() {
  const { microsites, products, coupons, rootDomain, serverIp, stats7d } =
    await getAdminMicrositesData();
  return (
    <MicrositesManagerClient
      initialMicrosites={microsites}
      initialProducts={products}
      initialCoupons={coupons}
      initialRootDomain={rootDomain}
      initialServerIp={serverIp}
      initialStats7d={stats7d}
    />
  );
}

export default function AdminMicrositesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Hero Product Domains
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Launch standalone product pages on custom subdomains with their own theme, offers, and live SSL status.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={4} />}>
        <MicrositesDataLoader />
      </Suspense>
    </div>
  );
}
