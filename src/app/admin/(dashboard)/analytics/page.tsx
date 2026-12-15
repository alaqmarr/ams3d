import React, { Suspense } from "react";
import { AnalyticsManagerClient } from "@/components/admin/AnalyticsManagerClient";
import { KpiCardsSkeleton } from "@/components/ui/Skeletons";
import { getAdminMicrositeOptions } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function AnalyticsDataLoader() {
  const microsites = await getAdminMicrositeOptions();
  return <AnalyticsManagerClient initialMicrosites={microsites} />;
}

export default function AdminAnalyticsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Inbuilt Analytics
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          First-party traffic, conversion funnel, hero subdomain performance, and sales attribution.
        </p>
      </div>

      <Suspense fallback={<KpiCardsSkeleton count={4} />}>
        <AnalyticsDataLoader />
      </Suspense>
    </div>
  );
}
