import React from "react";
import { notFound } from "next/navigation";
import { OrderDetailClient } from "@/components/admin/OrderDetailClient";
import { getAdminOrderDetail } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getAdminOrderDetail(id);
  if (!detail) {
    notFound();
  }

  return (
    <OrderDetailClient
      initialOrder={detail.order}
      initialItems={detail.items}
    />
  );
}
