import React, { Suspense } from "react";
import { OrdersManagerClient } from "@/components/admin/OrdersManagerClient";
import { TableRowsSkeleton } from "@/components/ui/Skeletons";
import { getAdminOrdersList } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

async function OrdersDataLoader() {
  const orders = await getAdminOrdersList();
  return <OrdersManagerClient initialOrders={orders} />;
}

export default function AdminOrdersPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Orders
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Inspect custom build specs, map pins, status updates, and batch actions.
        </p>
      </div>

      <Suspense fallback={<TableRowsSkeleton rows={6} />}>
        <OrdersDataLoader />
      </Suspense>
    </div>
  );
}
