"use client";

import React, { useState } from "react";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Fields";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { Badge } from "@/components/ui/Primitives";
import { IconCheck, IconExternalLink } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

const STAGES = [
  { key: "new", label: "Queued" },
  { key: "design_review", label: "Slicing & Review" },
  { key: "printing", label: "Printing" },
  { key: "quality_check", label: "QC & Finishing" },
  { key: "shipped", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
];

interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  shippingMethodName: string;
  shippingCostPaise: number;
  subtotalPaise: number;
  couponCode?: string;
  discountPaise?: number;
  totalPaise: number;
  city: string;
  state: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  trackingNumber: string;
  trackingUrl: string;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    variantName: string;
    colorName: string;
    colorHex: string;
    quantity: number;
    lineTotalPaise: number;
    customizations: Record<string, unknown>;
  }>;
}

export function TrackOrderClient({
  initialOrderNumber = "",
  currencySymbol = "₹",
}: {
  initialOrderNumber?: string;
  currencySymbol?: string;
}) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const lookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderNumber.trim() || !contact.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
          contact: contact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Order not found",
          description: data.error || "Check your order number and email/phone.",
        });
        setOrder(null);
        return;
      }
      setOrder(data.order);
    } finally {
      setLoading(false);
    }
  };

  const currentStageIdx = order
    ? STAGES.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="flex flex-col gap-8">
      <form
        onSubmit={lookup}
        className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end shadow-[var(--shadow-sm)]"
      >
        <div className="md:col-span-5">
          <Input
            label="Order number"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="e.g. AMS-2026-A1B2C3"
            className="font-mono uppercase"
          />
        </div>
        <div className="md:col-span-5">
          <Input
            label="Email or phone used at checkout"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="you@domain.com or +91…"
          />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" variant="accent" fullWidth loading={loading}>
            Track order
          </Button>
        </div>
      </form>

      {order && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col gap-6 shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
            <div>
              <div className="text-xs text-[var(--ink-muted)]">Order reference</div>
              <h2 className="font-mono font-bold text-2xl text-[var(--ink)]">
                {order.orderNumber}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={order.status === "cancelled" ? "danger" : "accent"}>
                {order.status.replace(/_/g, " ")}
              </Badge>
              <Badge tone={order.paymentStatus === "paid" ? "ok" : "neutral"}>
                Payment: {order.paymentStatus}
              </Badge>
            </div>
          </div>

          {order.status !== "cancelled" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {STAGES.map((stage, idx) => {
                const done = currentStageIdx >= idx;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-[var(--radius-md)] border p-3 text-xs flex items-center gap-2 ${
                      done
                        ? "border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)] font-semibold"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        done
                          ? "bg-[var(--ok)] text-white"
                          : "bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {done ? <IconCheck size={12} /> : idx + 1}
                    </span>
                    <span className="truncate">{stage.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {order.trackingNumber && (
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Courier tracking number
                </div>
                <div className="font-mono font-semibold text-base text-[var(--ink)]">
                  {order.trackingNumber}
                </div>
              </div>
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                  <span>Open courier tracking</span>
                  <IconExternalLink size={15} />
                </a>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-display font-semibold text-lg text-[var(--ink)]">
                Items in print queue
              </h3>
              <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[var(--radius-md)]">
                {order.items.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-sm text-[var(--ink)]">
                          {item.quantity}× {item.productName}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] flex items-center gap-2 mt-0.5">
                          {item.variantName && <span>{item.variantName}</span>}
                          {item.colorName && (
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/20"
                                style={{ backgroundColor: item.colorHex || "#1B1A18" }}
                              />
                              {item.colorName}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {formatMoney(item.lineTotalPaise, currencySymbol)}
                      </span>
                    </div>

                    {Object.keys(item.customizations || {}).length > 0 && (
                      <div className="mt-1 text-xs text-[var(--ink-muted)] flex flex-wrap gap-x-4 gap-y-1">
                        {Object.entries(item.customizations).map(([k, v]) => (
                          <span key={k}>
                            {k.replace(/_/g, " ")}: <strong className="text-[var(--ink)]">{String(v)}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm pt-2">
                <span className="text-[var(--ink-muted)]">
                  Shipping ({order.shippingMethodName}) to {order.city}, {order.pincode}
                </span>
                <div className="flex items-center gap-3">
                  {order.discountPaise && order.discountPaise > 0 ? (
                    <span className="text-xs font-mono text-[var(--ok)]">
                      {order.couponCode ? `${order.couponCode} ` : ""}saved{" "}
                      {formatMoney(order.discountPaise, currencySymbol)}
                    </span>
                  ) : null}
                  <span className="font-mono font-bold text-base tabular-nums">
                    Total: {formatMoney(order.totalPaise, currencySymbol)}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              {order.lat !== null && order.lng !== null ? (
                <MapPinPicker
                  lat={order.lat}
                  lng={order.lng}
                  readOnly
                  heightClass="h-[240px]"
                  title="Delivery map pin"
                />
              ) : (
                <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-5 text-sm text-[var(--ink-muted)]">
                  Destination: {order.city}, {order.state} {order.pincode}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
