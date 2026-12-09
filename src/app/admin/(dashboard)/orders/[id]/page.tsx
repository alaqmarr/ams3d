"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Fields";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { Badge } from "@/components/ui/Primitives";
import { IconExternalLink } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface OrderDetail {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  lat: number | null;
  lng: number | null;
  formattedMapAddress: string;
  shippingMethodName: string;
  shippingCostPaise: number;
  couponCode?: string;
  discountPaise?: number;
  subtotalPaise: number;
  totalPaise: number;
  paymentMethod: string;
  paymentStatus: "pending" | "paid" | "refunded";
  status:
    | "new"
    | "design_review"
    | "printing"
    | "quality_check"
    | "shipped"
    | "delivered"
    | "cancelled";
  trackingNumber: string;
  trackingUrl: string;
  customerNotes: string;
  adminNotes: string;
}

interface OrderItemRow {
  id: string;
  productName: string;
  variantName: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  customizationsJson: string;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [status, setStatus] = useState<OrderDetail["status"]>("new");
  const [paymentStatus, setPaymentStatus] =
    useState<OrderDetail["paymentStatus"]>("pending");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const res = await fetch(`/api/admin/orders/${params.id}`);
      if (!res.ok) return;
      const data = await res.json();
      setOrder(data.order);
      setItems(data.items || []);
      setStatus(data.order.status);
      setPaymentStatus(data.order.paymentStatus);
      setTrackingNumber(data.order.trackingNumber || "");
      setTrackingUrl(data.order.trackingUrl || "");
      setAdminNotes(data.order.adminNotes || "");
    };
    void load();
  }, [params.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          paymentStatus,
          trackingNumber,
          trackingUrl,
          adminNotes,
        }),
      });
      if (!res.ok) {
        sileo.error({ title: "Failed to update order" });
        return;
      }
      const data = await res.json();
      setOrder(data.order);
      sileo.success({ title: "Order status updated" });
    } finally {
      setSaving(false);
    }
  };

  if (!order) {
    return (
      <div className="p-8 text-sm text-[var(--ink-muted)]">
        Loading order specification…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            &larr; Back to orders
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-mono font-bold text-2xl sm:text-3xl text-[var(--ink)]">
              {order.orderNumber}
            </h1>
            <Badge tone="accent">{order.status.replace(/_/g, " ")}</Badge>
          </div>
        </div>
        <div className="font-mono font-bold text-2xl tabular-nums text-[var(--ink)]">
          {formatMoney(order.totalPaise)}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6 min-w-0">
          {/* Custom Items & Print Specifications */}
          <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Items &amp; customer customizations
            </h2>
            <div className="divide-y divide-[var(--border)]">
              {items.map((item) => {
                let parsedCustoms: Record<string, unknown> = {};
                try {
                  parsedCustoms = JSON.parse(item.customizationsJson || "{}");
                } catch {
                  parsedCustoms = {};
                }
                return (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[var(--ink)]">
                          {item.quantity}× {item.productName}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] flex items-center gap-2 mt-0.5">
                          {item.variantName && <span>{item.variantName}</span>}
                          {item.colorName && (
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="w-3 h-3 rounded-full border border-black/20"
                                style={{ backgroundColor: item.colorHex || "#1B1A18" }}
                              />
                              {item.colorName}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-sm tabular-nums">
                        {formatMoney(item.lineTotalPaise)}
                      </span>
                    </div>

                    {Object.keys(parsedCustoms).length > 0 && (
                      <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1">
                        {Object.entries(parsedCustoms).map(([k, v]) => {
                          const str = String(v);
                          const isUrl = str.startsWith("/") || str.startsWith("http");
                          return (
                            <div
                              key={k}
                              className="flex items-center justify-between gap-3"
                            >
                              <span className="text-[var(--ink-muted)]">
                                {k.replace(/_/g, " ")}
                              </span>
                              {isUrl ? (
                                <a
                                  href={str}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[var(--accent)] hover:underline inline-flex items-center gap-1 font-medium"
                                >
                                  <span>Open attachment</span>
                                  <IconExternalLink size={12} />
                                </a>
                              ) : (
                                <span className="font-semibold text-[var(--ink)]">
                                  {str}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Customer Address & Pinned Map */}
          <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Customer &amp; delivery pin
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-[var(--ink-muted)]">Recipient</div>
                <div className="font-semibold text-[var(--ink)]">
                  {order.customerName}
                </div>
                <div className="text-xs font-mono text-[var(--ink-muted)]">
                  {order.customerPhone} · {order.customerEmail}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--ink-muted)]">Shipping method</div>
                <div className="font-semibold text-[var(--ink)]">
                  {order.shippingMethodName}
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Payment: {order.paymentMethod.toUpperCase()}
                  {order.couponCode && order.discountPaise ? (
                    <span className="block font-mono text-[11px] text-[var(--ok)] mt-1">
                      Coupon {order.couponCode} (-₹{(order.discountPaise / 100).toFixed(0)})
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="text-sm text-[var(--ink)] bg-[var(--bg)] rounded-[var(--radius-md)] border border-[var(--border)] p-3.5">
              <div>{order.addressLine1}</div>
              {order.addressLine2 && <div>{order.addressLine2}</div>}
              {order.landmark && (
                <div className="text-xs text-[var(--ink-muted)]">
                  Landmark: {order.landmark}
                </div>
              )}
              <div className="font-medium mt-1">
                {order.city}, {order.state}{" "}
                <span className="font-mono">({order.pincode})</span>
              </div>
            </div>

            {order.customerNotes && (
              <div className="text-xs text-[var(--ink-muted)]">
                Customer note:{" "}
                <span className="text-[var(--ink)]">{order.customerNotes}</span>
              </div>
            )}

            {order.lat !== null && order.lng !== null && (
              <MapPinPicker
                lat={order.lat}
                lng={order.lng}
                formattedAddress={order.formattedMapAddress}
                readOnly
                heightClass="h-[260px]"
                title="Customer pinned drop coordinates"
              />
            )}
          </section>
        </div>

        {/* Right: Workflow Update Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 lg:sticky lg:top-6"
        >
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            Update production &amp; dispatch
          </h2>

          <Select
            label="Production status"
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderDetail["status"])}
          >
            <option value="new">New order</option>
            <option value="design_review">Design review &amp; slicing</option>
            <option value="printing">3D Printing in progress</option>
            <option value="quality_check">Quality inspection</option>
            <option value="shipped">Dispatched / Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </Select>

          <Select
            label="Payment status"
            value={paymentStatus}
            onChange={(e) =>
              setPaymentStatus(e.target.value as OrderDetail["paymentStatus"])
            }
          >
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </Select>

          <Input
            label="Courier tracking number"
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="AWB / Docket ID"
            className="font-mono"
          />

          <Input
            label="Courier tracking URL"
            type="url"
            value={trackingUrl}
            onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="https://…"
          />

          <Textarea
            label="Internal studio notes"
            rows={3}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="Nozzle size, spool batch, or dispatch remarks…"
          />

          <Button type="submit" variant="accent" fullWidth loading={saving}>
            Save order updates
          </Button>
        </form>
      </div>
    </div>
  );
}
