"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Fields";
import { IconMapPin, IconSearch } from "@/components/ui/Icons";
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
  sourceHost?: string;
  micrositeId?: string;
  totalPaise: number;
  status: string;
  paymentStatus: string;
  itemCount: number;
  createdAt: string;
}

const ORDER_STATUSES = [
  "new",
  "design_review",
  "printing",
  "quality_check",
  "shipped",
  "delivered",
  "cancelled",
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("printing");

  const load = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/orders?status=${encodeURIComponent(statusFilter)}`
      );
      const data = await res.json();
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.pincode.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const runBulk = async (
    action: string,
    data?: Record<string, unknown>,
    targetIds = selectedIds,
    msg = "Orders updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "orders",
        ids: targetIds,
        action,
        data,
      }),
    });
    if (!res.ok) {
      sileo.error({ title: "Bulk action failed" });
      return;
    }
    sileo.success({ title: msg });
    if (action === "delete") setSelectedIds([]);
    await load();
  };

  const deleteSingle = async (id: string) => {
    const res = await fetch(`/api/admin/orders/${id}`, { method: "DELETE" });
    if (!res.ok) {
      sileo.error({ title: "Could not delete order" });
      return;
    }
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    sileo.success({ title: "Order deleted" });
    await load();
  };

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((o) => selectedIds.includes(o.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const vis = new Set(filtered.map((o) => o.id));
      setSelectedIds((prev) => prev.filter((id) => !vis.has(id)));
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...filtered.map((o) => o.id)]),
      ]);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Orders ({filtered.length})
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Inspect custom build specs, map pins, status updates, and batch actions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-60">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, name, phone, PIN..."
              aria-label="Search orders"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-sm"
            />
            <IconSearch
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            />
          </div>
          <div className="w-48">
            <Select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, " ")}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onBulkDelete={() =>
          runBulk("delete", undefined, selectedIds, "Selected orders deleted")
        }
      >
        <div className="inline-flex items-center gap-1.5">
          <select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
            aria-label="Bulk order status"
            className="min-h-[34px] px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs"
          >
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              void runBulk("set_status", { status: bulkStatus }, selectedIds, "Updated order status")
            }
          >
            Set status
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            void runBulk("set_payment_status", { paymentStatus: "paid" }, selectedIds, "Marked orders paid")
          }
        >
          Mark paid
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            void runBulk("set_payment_status", { paymentStatus: "pending" }, selectedIds, "Marked orders pending")
          }
        >
          Mark pending
        </Button>
      </BulkActionBar>

      {loading ? (
        <div className="p-8 text-sm text-[var(--ink-muted)]">Loading orders...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
          No orders match this filter.
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink-muted)]">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible orders"
                      className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4 font-semibold">Order</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Destination &amp; Pin</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((o) => {
                  const checked = selectedIds.includes(o.id);
                  return (
                    <tr
                      key={o.id}
                      className={checked ? "bg-[var(--accent-soft)]/30" : "hover:bg-[var(--bg)]/60"}
                    >
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(o.id)
                                ? prev.filter((x) => x !== o.id)
                                : [...prev, o.id]
                            )
                          }
                          aria-label={`Select order ${o.orderNumber}`}
                          className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                        />
                      </td>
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
                        {o.sourceHost &&
                          !o.sourceHost.startsWith("127.") &&
                          !o.sourceHost.startsWith("localhost") &&
                          o.sourceHost !== "ams4printing.com" &&
                          o.sourceHost !== "www.ams4printing.com" && (
                            <div className="mt-1">
                              <Badge tone="info">{o.sourceHost}</Badge>
                            </div>
                          )}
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
                          <button
                            type="button"
                            onClick={() =>
                              void runBulk(
                                "set_payment_status",
                                { paymentStatus: o.paymentStatus === "paid" ? "pending" : "paid" },
                                [o.id],
                                "Updated payment status"
                              )
                            }
                            className="cursor-pointer"
                            title="Click to toggle payment status"
                          >
                            <Badge tone={o.paymentStatus === "paid" ? "ok" : "neutral"}>
                              {o.paymentStatus}
                            </Badge>
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatMoney(o.totalPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/admin/orders/${o.id}`}
                            className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)]"
                          >
                            Open
                          </Link>
                          <QuickDeleteButton
                            compact
                            onConfirm={() => deleteSingle(o.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {filtered.map((o) => (
              <div
                key={o.id}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(o.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(o.id)
                            ? prev.filter((x) => x !== o.id)
                            : [...prev, o.id]
                        )
                      }
                      className="mt-1 w-4 h-4 accent-[var(--accent)]"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono font-semibold text-sm text-[var(--accent)]"
                      >
                        {o.orderNumber}
                      </Link>
                      <div className="text-xs text-[var(--ink)] mt-0.5">
                        {o.customerName} · {o.pincode}
                      </div>
                    </div>
                  </label>
                  <div className="font-mono font-bold text-sm tabular-nums shrink-0">
                    {formatMoney(o.totalPaise)}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <Badge tone="accent">{o.status.replace(/_/g, " ")}</Badge>
                  <QuickDeleteButton compact onConfirm={() => deleteSingle(o.id)} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
