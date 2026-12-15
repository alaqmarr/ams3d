import React, { Suspense } from "react";
import { SettingsManagerClient } from "@/components/admin/SettingsManagerClient";
import { FormCardSkeleton } from "@/components/ui/Skeletons";
import { getAdminSettingsData } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function SettingsDataLoader() {
  const { config, r2, redis, maps, users } = await getAdminSettingsData();
  return (
    <SettingsManagerClient
      initialConfig={config}
      initialR2={r2}
      initialRedis={redis}
      initialMaps={maps}
      initialUsers={users}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Dynamic site configuration
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Control branding, logo, contact info, homepage copy, colors, encrypted R2 credentials, and admin access.
        </p>
      </div>

      <Suspense fallback={<FormCardSkeleton />}>
        <SettingsDataLoader />
      </Suspense>
    </div>
  );
}
