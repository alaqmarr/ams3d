import React, { Suspense } from "react";
import { InquiriesManagerClient } from "@/components/admin/InquiriesManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminInquiriesList } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function InquiriesDataLoader() {
  const inquiries = await getAdminInquiriesList();
  return <InquiriesManagerClient initialInquiries={inquiries} />;
}

export default function AdminInquiriesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Custom print requests
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Review STL uploads, batch inquiries, and contact messages.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={5} />}>
        <InquiriesDataLoader />
      </Suspense>
    </div>
  );
}
