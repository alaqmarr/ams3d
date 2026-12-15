import React, { Suspense } from "react";
import { MediaManagerClient } from "@/components/admin/MediaManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminMediaList } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function MediaDataLoader() {
  const assets = await getAdminMediaList();
  return <MediaManagerClient initialAssets={assets} />;
}

export default function AdminMediaPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Media library
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Files upload to Cloudflare R2 when configured, or local storage otherwise.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={5} />}>
        <MediaDataLoader />
      </Suspense>
    </div>
  );
}
