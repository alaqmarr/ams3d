"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Primitives";
import { Select } from "@/components/ui/Fields";
import { IconMapPin } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  shippingMethodName: string;
  totalPaise: number;
  status: string;
  paymentStatus: string;
  itemCount: number;
  createdAt: string;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let activeFlag = true;
    fetch(`/api/admin/orders?status=${encodeURIComponent(statusFilter)}`)
      .then((res) => res.json())
      .then((data) => {
        if (activeFlag) setOrders(data.orders || []);
      })
      .finally(() => {
        if (activeFlag) setLoading(false);
      });
    return () => {
      activeFlag = false;
    };
  }, [statusFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Orders &amp; dispatch queue
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Inspect custom text/color specs, pinned doorstep map coordinates, and courier tracking.
          </p>
        </div>
        <div className="w-52">
          <Select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="design_review">Design review</option>
            <option value="printing">Printing</option>
            <option value="quality_check">Quality check</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-sm text-[var(--ink-muted)]">Loading orders…</div>
      ) : orders.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
          No orders match this status filter.
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink-muted)]">
                  <th className="py-3 px-4 font-semibold">Order</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Destination &amp; Pin</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--bg)]/60">
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono font-semibold text-[var(--accent)] hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {o.itemCount} items · {o.shippingMethodName}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[var(--ink)]">
                        {o.customerName}
                      </div>
                      <div className="text-xs font-mono text-[var(--ink-muted)]">
                        {o.customerPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="text-[var(--ink)]">
                        {o.city} · <span className="font-mono">{o.pincode}</span>
                      </div>
                      {o.lat !== null && o.lng !== null && (
                        <div className="text-[var(--ok)] inline-flex items-center gap-1 mt-0.5 font-mono">
                          <IconMapPin size={12} />
                          <span>
                            {o.lat.toFixed(4)}, {o.lng.toFixed(4)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Badge tone={o.status === "cancelled" ? "danger" : "accent"}>
                          {o.status.replace(/_/g, " ")}
                        </Badge>
                        <Badge tone={o.paymentStatus === "paid" ? "ok" : "neutral"}>
                          {o.paymentStatus}
                        </Badge>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatMoney(o.totalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {orders.map((o) => (
              <Link
                key={o.id}
                href={`/admin/orders/${o.id}`}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-sm text-[var(--accent)]">
                    {o.orderNumber}
                  </div>
                  <div className="text-xs text-[var(--ink)] mt-0.5">
                    {o.customerName} · {o.pincode}
                  </div>
                  <div className="mt-1.5 flex gap-1.5">
                    <Badge tone="accent">{o.status.replace(/_/g, " ")}</Badge>
                  </div>
                </div>
                <div className="font-mono font-bold text-sm tabular-nums shrink-0">
                  {formatMoney(o.totalPaise)}
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
