"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Fields";
import { MapPinPicker, type MapLocationValue } from "@/components/ui/MapPinPicker";
import { Badge } from "@/components/ui/Primitives";
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconMapPin,
  IconTag,
  IconTruck,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { PromoStripBanner } from "./AnnouncementBar";
import { useCart } from "@/lib/cart-context";
import { formatMoney } from "@/lib/format";
import {
  getActiveMicrositeContext,
  trackAnalyticsEvent,
} from "@/lib/analytics-client";
import { buildCartEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { PincodeValidationResult } from "@/lib/pincode";
import type { PublicBanner } from "@/lib/promotions";
import type { SiteConfig } from "@/lib/settings";

interface PublicCouponOffer {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: "percent" | "fixed" | "free_shipping";
  discountValue: number;
  maxDiscountPaise: number | null;
  minOrderPaise: number;
  endsAt: string | null;
  maxTotalUses: number | null;
  usedCount: number;
  remainingUses?: number | null;
  maxUsesPerUser: number | null;
  firstOrderOnly: boolean;
  culturalOnly: boolean;
  autoApply: boolean;
}

interface AppliedCouponState {
  code: string;
  title: string;
  message: string;
  discountPaise: number;
  shippingDiscountPaise: number;
  totalSavingsPaise: number;
}

export function CheckoutClient({
  config,
  checkoutBanners = [],
}: {
  config: SiteConfig;
  checkoutBanners?: PublicBanner[];
}) {
  const { items, subtotalPaise, clearCart, hydrated } = useCart();
  const currency = config.brand.currencySymbol;

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");

  const [pinCoords, setPinCoords] = useState<{
    lat: number;
    lng: number;
    formattedAddress: string;
    pinned: boolean;
  }>({
    lat: config.contact.studioLat || 17.4399,
    lng: config.contact.studioLng || 78.4983,
    formattedAddress: "",
    pinned: false,
  });

  const [pinValidation, setPinValidation] =
    useState<PincodeValidationResult | null>(null);
  const [validatingPin, setValidatingPin] = useState(false);
  const [selectedShippingId, setSelectedShippingId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "upi_manual">(
    config.shipping.allowCod ? "cod" : "upi_manual"
  );

  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    totalPaise: number;
    couponCode?: string;
    discountPaise?: number;
    shippingMethodName: string;
  } | null>(null);

  // Dynamic Coupons State
  const [availableOffers, setAvailableOffers] = useState<PublicCouponOffer[]>([]);
  const [couponInput, setCouponInput] = useState(() => {
    if (typeof window === "undefined") return "";
    const q = new URLSearchParams(window.location.search).get("coupon") || "";
    if (q) return q.trim().toUpperCase();
    return getActiveMicrositeContext().couponCode.toUpperCase();
  });
  const [micrositeId] = useState(() => {
    if (typeof window === "undefined") return "";
    const q = new URLSearchParams(window.location.search).get("microsite") || "";
    if (q) return q.trim();
    return getActiveMicrositeContext().micrositeId;
  });
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  useEffect(() => {
    trackAnalyticsEvent({ eventType: "checkout_start", micrositeId });
  }, [micrositeId]);
  const [manualRemovedCoupon, setManualRemovedCoupon] = useState(false);

  const validatePin = async (code: string) => {
    const clean = code.trim();
    if (clean.length < 4) return;
    setValidatingPin(true);
    try {
      const res = await fetch("/api/shipping/validate-pincode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode: clean, subtotalPaise }),
      });
      const data = (await res.json()) as PincodeValidationResult;
      setPinValidation(data);
      if (data.city && !city) setCity(data.city);
      if (data.state && !stateName) setStateName(data.state);
      if (data.serviceable && data.shippingMethods.length > 0) {
        setSelectedShippingId((prev) =>
          data.shippingMethods.some((m) => m.id === prev)
            ? prev
            : data.shippingMethods[0].id
        );
      } else {
        setSelectedShippingId("");
      }
      if (!data.codAvailable || !config.shipping.allowCod) {
        setPaymentMethod("upi_manual");
      }
    } finally {
      setValidatingPin(false);
    }
  };

  useEffect(() => {
    const clean = pincode.trim();
    if (clean.length !== 6) return;
    let cancelled = false;
    fetch("/api/shipping/validate-pincode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pincode: clean, subtotalPaise }),
    })
      .then((res) => res.json())
      .then((data: PincodeValidationResult) => {
        if (cancelled) return;
        setPinValidation(data);
        if (data.serviceable && data.shippingMethods.length > 0) {
          setSelectedShippingId((prev) =>
            data.shippingMethods.some((m) => m.id === prev)
              ? prev
              : data.shippingMethods[0].id
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalPaise]);

  const handleMapChange = (loc: MapLocationValue) => {
    setPinCoords({
      lat: loc.lat,
      lng: loc.lng,
      formattedAddress: loc.formattedAddress || "",
      pinned: true,
    });
    if (loc.city) setCity(loc.city);
    if (loc.state) setStateName(loc.state);
    if (loc.pincode) {
      const cleanPin = loc.pincode.replace(/\s+/g, "");
      setPincode(cleanPin);
      if (cleanPin.length >= 4) {
        void validatePin(cleanPin);
      }
    }
  };

  const selectedMethod =
    pinValidation?.shippingMethods.find((m) => m.id === selectedShippingId) ||
    null;
  const shippingCostPaise = selectedMethod ? selectedMethod.costPaise : 0;

  const evaluateCouponCode = async (
    rawCode: string,
    silent = false
  ): Promise<boolean> => {
    const code = rawCode.trim().toUpperCase();
    if (!code || items.length === 0) return false;
    if (!silent) {
      setApplyingCoupon(true);
      setCouponError("");
    }
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          subtotalPaise,
          shippingCostPaise,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            colorId: item.colorId,
            quantity: item.quantity,
            customizations: Object.fromEntries(
              item.customizations.map((c) => [
                c.fieldKey,
                c.value === "true" ? true : c.value === "false" ? false : c.value,
              ])
            ),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        if (!silent) {
          setCouponError(data.message || "Promo code cannot be applied.");
        }
        setAppliedCoupon((prev) => (prev?.code === code ? null : prev));
        return false;
      }

      setAppliedCoupon({
        code: data.coupon?.code || code,
        title: data.coupon?.title || code,
        message: data.message,
        discountPaise: data.discountPaise || 0,
        shippingDiscountPaise: data.shippingDiscountPaise || 0,
        totalSavingsPaise: data.totalSavingsPaise || 0,
      });
      setCouponInput(data.coupon?.code || code);
      setCouponError("");
      trackAnalyticsEvent({ eventType: "coupon_apply", micrositeId });
      if (!silent) {
        sileo.success({ title: data.message });
      }
      return true;
    } catch {
      if (!silent) {
        setCouponError("Unable to verify promo code right now.");
      }
      return false;
    } finally {
      if (!silent) {
        setApplyingCoupon(false);
      }
    }
  };

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/coupons/validate")
      .then((res) => (res.ok ? res.json() : { coupons: [] }))
      .then((d) => {
        if (!activeFlag) return;
        setAvailableOffers(d.coupons || []);
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || items.length === 0) return;
    const autoCandidate = !appliedCoupon && !manualRemovedCoupon
      ? availableOffers.find((o) => o.autoApply)
      : null;
    const targetCode =
      appliedCoupon?.code ||
      (!manualRemovedCoupon ? couponInput.trim().toUpperCase() : "") ||
      autoCandidate?.code ||
      "";
    if (!targetCode) return;

    let cancelled = false;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: targetCode,
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        subtotalPaise,
        shippingCostPaise,
        items: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          colorId: item.colorId,
          quantity: item.quantity,
          customizations: Object.fromEntries(
            item.customizations.map((c) => [
              c.fieldKey,
              c.value === "true" ? true : c.value === "false" ? false : c.value,
            ])
          ),
        })),
      }),
    })
      .then(async (res) => {
        if (cancelled) return;
        const data = await res.json();
        if (res.ok && data.valid) {
          setAppliedCoupon({
            code: data.coupon?.code || targetCode,
            title: data.coupon?.title || targetCode,
            message: data.message,
            discountPaise: data.discountPaise || 0,
            shippingDiscountPaise: data.shippingDiscountPaise || 0,
            totalSavingsPaise: data.totalSavingsPaise || 0,
          });
          setCouponInput(data.coupon?.code || targetCode);
          setCouponError("");
        } else if (appliedCoupon?.code === targetCode) {
          setAppliedCoupon(null);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hydrated,
    subtotalPaise,
    shippingCostPaise,
    customerEmail,
    customerPhone,
    availableOffers.length,
  ]);

  const itemDiscountPaise = appliedCoupon?.discountPaise || 0;
  const shippingDiscountPaise = appliedCoupon?.shippingDiscountPaise || 0;
  const totalSavingsPaise = itemDiscountPaise + shippingDiscountPaise;
  const netSubtotalPaise = Math.max(0, subtotalPaise - itemDiscountPaise);
  const netShippingPaise = Math.max(0, shippingCostPaise - shippingDiscountPaise);
  const totalPaise = netSubtotalPaise + netShippingPaise;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinValidation?.serviceable || !selectedMethod) {
      sileo.warning({
        title: "Verify PIN code first",
        description: "Please verify your delivery PIN code and pick a shipping method.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerName,
        customerEmail,
        customerPhone,
        addressLine1,
        addressLine2,
        landmark,
        city,
        state: stateName,
        pincode: pincode.trim(),
        country: config.shipping.defaultCountry || "India",
        lat: pinCoords.pinned ? pinCoords.lat : null,
        lng: pinCoords.pinned ? pinCoords.lng : null,
        formattedMapAddress: pinCoords.formattedAddress,
        shippingMethodId: selectedMethod.id,
        paymentMethod,
        couponCode: appliedCoupon?.code || "",
        micrositeId,
        sourceHost: typeof window !== "undefined" ? window.location.hostname : "",
        customerNotes,
        items: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          colorId: item.colorId,
          quantity: item.quantity,
          customizations: Object.fromEntries(
            item.customizations.map((c) => [
              c.fieldKey,
              c.value === "true" ? true : c.value === "false" ? false : c.value,
            ])
          ),
        })),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Order could not be placed",
          description: data.error || "Please review your details.",
        });
        return;
      }

      clearCart();
      setConfirmedOrder({
        orderNumber: data.orderNumber,
        totalPaise: data.totalPaise,
        couponCode: data.couponCode,
        discountPaise: data.discountPaise,
        shippingMethodName: data.shippingMethodName,
      });
      sileo.success({
        title: `Order ${data.orderNumber} placed`,
        description: "Your custom print specifications are now queued.",
      });
    } catch {
      sileo.error({
        title: "Network error",
        description: "Unable to submit order. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto rounded-[var(--radius-lg)] border border-[var(--ok)]/30 bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-4 shadow-[var(--shadow-md)]">
        <div className="w-14 h-14 rounded-full bg-[var(--ok)] text-white flex items-center justify-center">
          <IconCheck size={26} />
        </div>
        <h1 className="font-display font-bold text-3xl text-[var(--ink)]">
          Order confirmed
        </h1>
        <p className="text-base text-[var(--ink-muted)] max-w-md">
          Thank you for ordering with {config.brand.businessName}. We will check your custom details and start printing your order soon.
        </p>

        <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 flex items-center justify-between gap-3">
          <div className="text-left">
            <div className="text-xs text-[var(--ink-muted)]">Order number</div>
            <div className="font-mono font-bold text-lg text-[var(--ink)]">
              {confirmedOrder.orderNumber}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(confirmedOrder.orderNumber);
              sileo.info({ title: "Copied order number" });
            }}
            className="min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <IconCopy size={14} />
            Copy
          </button>
        </div>

        <div className="text-sm text-[var(--ink-muted)]">
          Total: <strong className="font-mono text-[var(--ink)]">{formatMoney(confirmedOrder.totalPaise, currency)}</strong> · {confirmedOrder.shippingMethodName}
          {confirmedOrder.couponCode && confirmedOrder.discountPaise ? (
            <span className="block text-xs font-mono text-[var(--ok)] mt-1">
              Promo {confirmedOrder.couponCode} saved {formatMoney(confirmedOrder.discountPaise, currency)}
            </span>
          ) : null}
        </div>

        {paymentMethod === "upi_manual" && config.shipping.upiId && (
          <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 text-sm text-left">
            <div className="font-semibold text-[var(--ink)]">
              Complete UPI payment
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Pay <span className="font-mono font-semibold text-[var(--ink)]">{formatMoney(confirmedOrder.totalPaise, currency)}</span> to UPI ID{" "}
              <span className="font-mono font-semibold text-[var(--ink)]">{config.shipping.upiId}</span> ({config.shipping.upiDisplayName}) with reference{" "}
              <span className="font-mono">{confirmedOrder.orderNumber}</span>.
            </p>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3 mt-2">
          <Link href={`/track-order?order=${encodeURIComponent(confirmedOrder.orderNumber)}`}>
            <Button variant="accent">Track print progress</Button>
          </Link>
          <Link href="/products">
            <Button variant="secondary">Continue browsing</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
        Loading your cart...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-3">
        <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
          Your cart is empty
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Add a custom 3D printed item before checking out.
        </p>
        <Link href="/products">
          <Button variant="accent">Shop all items</Button>
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left: Customer, Map Pin, PIN Code & Shipping */}
      <div className="lg:col-span-7 flex flex-col gap-6 min-w-0">
        {checkoutBanners.length > 0 && <PromoStripBanner banners={checkoutBanners} />}
        {/* 1. Customer Contact */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-display font-semibold text-xl text-[var(--ink)]">
            Customer details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full name"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Recipient name"
            />
            <Input
              label="Phone / WhatsApp"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+91 …"
            />
          </div>
          <Input
            label="Email address"
            type="email"
            required
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="For order tracking & print updates"
          />
        </section>

        {/* 2. Exact Map Pin Picker */}
        <section className="flex flex-col gap-2">
          <MapPinPicker
            lat={pinCoords.lat}
            lng={pinCoords.lng}
            formattedAddress={pinCoords.formattedAddress}
            onChange={handleMapChange}
            title="Pin your exact doorstep on the map"
          />
          {pinCoords.pinned && (
            <div className="text-xs text-[var(--ok)] font-medium inline-flex items-center gap-1.5 px-1">
              <IconMapPin size={14} />
              <span>
                Coordinates locked ({pinCoords.lat.toFixed(5)}, {pinCoords.lng.toFixed(5)}). Address and PIN code updated.
              </span>
            </div>
          )}
        </section>

        {/* 3. Address & PIN Code Validator */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-display font-semibold text-xl text-[var(--ink)]">
            Delivery address &amp; PIN validation
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1">
              <Input
                label="Postal PIN code"
                required
                inputMode="numeric"
                maxLength={10}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="e.g. 500015"
                className="font-mono"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              loading={validatingPin}
              onClick={() => void validatePin(pincode)}
            >
              Verify PIN code
            </Button>
          </div>

          {pinValidation && (
            <div
              className={`rounded-[var(--radius-md)] p-3.5 border text-sm ${
                pinValidation.serviceable
                  ? "bg-[var(--ok-soft)] border-[var(--ok)]/25 text-[var(--ink)]"
                  : "bg-[var(--danger-soft)] border-[var(--danger)]/25 text-[var(--danger)]"
              }`}
            >
              {pinValidation.message}
            </div>
          )}

          <Input
            label="House / Flat / Building & Street"
            required={!selectedMethod?.isPickup}
            value={addressLine1}
            onChange={(e) => setAddressLine1(e.target.value)}
            placeholder="House / Flat number, Street name"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Area / Locality (optional)"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              placeholder="Secunderabad / Jubilee Hills"
            />
            <Input
              label="Landmark (optional)"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Near main road or park"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="City"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              label="State"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
            />
          </div>
        </section>

        {/* 4. Shipping Method & Payment */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-center gap-2">
            <IconTruck size={18} className="text-[var(--accent)]" />
            <h2 className="font-display font-semibold text-xl text-[var(--ink)]">
              Shipping &amp; payment method
            </h2>
          </div>

          {!pinValidation ? (
            <p className="text-sm text-[var(--ink-muted)]">
              Enter and verify your PIN code above to unlock available courier and studio pickup methods.
            </p>
          ) : !pinValidation.serviceable ? (
            <p className="text-sm text-[var(--danger)]">
              We do not deliver automatically to this PIN code yet. Message us on WhatsApp or email for a manual delivery check.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {pinValidation.shippingMethods.map((method) => {
                const selected = method.id === selectedShippingId;
                return (
                  <label
                    key={method.id}
                    className={`p-4 rounded-[var(--radius-md)] border flex items-start justify-between gap-3 cursor-pointer transition-colors duration-150 ${
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/45"
                        : "border-[var(--border)] bg-[var(--bg)]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={selected}
                        onChange={() => setSelectedShippingId(method.id)}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <div>
                        <div className="font-semibold text-sm text-[var(--ink)]">
                          {method.name}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                          {method.description} · {method.minDays} to {method.maxDays} days transit
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-sm tabular-nums text-[var(--ink)] shrink-0">
                      {method.costPaise === 0
                        ? "Free"
                        : formatMoney(method.costPaise, currency)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)] flex flex-col gap-2.5">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Payment option
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`p-3.5 rounded-[var(--radius-md)] border flex items-center gap-3 cursor-pointer ${
                  paymentMethod === "cod"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/45"
                    : "border-[var(--border)] bg-[var(--bg)]"
                } ${
                  !config.shipping.allowCod ||
                  (pinValidation && !pinValidation.codAvailable)
                    ? "opacity-50 cursor-not-allowed"
                    : ""
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  disabled={
                    !config.shipping.allowCod ||
                    Boolean(pinValidation && !pinValidation.codAvailable)
                  }
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                  className="accent-[var(--accent)]"
                />
                <span className="text-sm font-medium text-[var(--ink)]">
                  Cash / UPI on Delivery
                </span>
              </label>

              <label
                className={`p-3.5 rounded-[var(--radius-md)] border flex items-center gap-3 cursor-pointer ${
                  paymentMethod === "upi_manual"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/45"
                    : "border-[var(--border)] bg-[var(--bg)]"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "upi_manual"}
                  onChange={() => setPaymentMethod("upi_manual")}
                  className="accent-[var(--accent)]"
                />
                <span className="text-sm font-medium text-[var(--ink)]">
                  Direct Studio UPI
                </span>
              </label>
            </div>
          </div>

          <Textarea
            label="Delivery or print notes (optional)"
            rows={2}
            value={customerNotes}
            onChange={(e) => setCustomerNotes(e.target.value)}
            placeholder="Gate code, call before arrival, or gift wrapping note…"
          />
        </section>
      </div>

      {/* Right: Order Summary */}
      <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col gap-5 shadow-[var(--shadow-sm)] min-w-0">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-xl text-[var(--ink)]">
            Order summary
          </h2>
          <Badge tone="neutral">{items.length} items</Badge>
        </div>

        <div className="divide-y divide-[var(--border)] max-h-[360px] overflow-y-auto scroll-contain pr-1">
          {items.map((item) => (
            <div key={item.cartItemId} className="py-3 first:pt-0 flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--ink)]">
                    {item.quantity}× {item.name}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {[item.variantName, item.colorName].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="font-mono font-medium tabular-nums shrink-0">
                  {formatMoney(item.unitPricePaise * item.quantity, currency)}
                </span>
              </div>
              {item.customizations.length > 0 && (
                <div className="text-xs text-[var(--ink-muted)] pl-2 border-l-2 border-[var(--border)] space-y-0.5">
                  {item.customizations.map((c) => (
                    <div key={c.fieldKey}>
                      {c.label}: <span className="text-[var(--ink)]">{c.displayValue}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Promo / Coupon Engine */}
        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink)] inline-flex items-center gap-1.5">
              <IconTag size={15} className="text-[var(--accent)]" />
              <span>Promo or offer code</span>
            </span>
            {appliedCoupon && (
              <button
                type="button"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput("");
                  setCouponError("");
                  setManualRemovedCoupon(true);
                }}
                className="text-xs text-[var(--ink-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
              >
                <IconClose size={12} />
                Remove
              </button>
            )}
          </div>

          <div className="flex items-stretch gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="ENTER CODE"
              aria-label="Promo code"
              className="flex-1 min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] font-mono text-sm uppercase text-[var(--ink)]"
            />
            <Button
              type="button"
              variant="secondary"
              loading={applyingCoupon}
              onClick={() => {
                setManualRemovedCoupon(false);
                void evaluateCouponCode(couponInput, false);
              }}
            >
              Apply
            </Button>
          </div>

          {appliedCoupon && (
            <div className="rounded-[var(--radius-sm)] bg-[var(--ok-soft)] border border-[var(--ok)]/25 px-3 py-2 text-xs text-[var(--ink)] flex items-center justify-between gap-2">
              <span className="font-medium">{appliedCoupon.message}</span>
              <span className="font-mono font-bold text-[var(--ok)] shrink-0">
                -{formatMoney(totalSavingsPaise, currency)}
              </span>
            </div>
          )}

          {couponError && (
            <div className="rounded-[var(--radius-sm)] bg-[var(--danger-soft)] border border-[var(--danger)]/25 px-3 py-2 text-xs text-[var(--danger)]">
              {couponError}
            </div>
          )}

          {availableOffers.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wide text-[var(--ink-muted)]">
                Available offers
              </div>
              <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto scroll-contain pr-0.5">
                {availableOffers.map((offer) => {
                  const isCurrent = appliedCoupon?.code === offer.code;
                  const summaryBadge =
                    offer.discountType === "percent"
                      ? `${offer.discountValue}% OFF`
                      : offer.discountType === "fixed"
                      ? `${formatMoney(offer.discountValue, currency)} OFF`
                      : "FREE SHIPPING";
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => {
                        setManualRemovedCoupon(false);
                        setCouponInput(offer.code);
                        void evaluateCouponCode(offer.code, false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
                        isCurrent
                          ? "border-[var(--ok)] bg-[var(--ok-soft)]"
                          : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[var(--ink)]">
                          {offer.code} · {summaryBadge}
                        </span>
                        {offer.maxTotalUses && offer.remainingUses !== undefined && offer.remainingUses !== null && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                            {offer.remainingUses}/{offer.maxTotalUses} left
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 line-clamp-1">
                        {offer.description || offer.title}
                        {offer.minOrderPaise > 0
                          ? ` · Min ${formatMoney(offer.minOrderPaise, currency)}`
                          : ""}
                        {offer.firstOrderOnly ? " · 1st order only" : ""}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[var(--border)] space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">Items subtotal</span>
            <span className="font-mono tabular-nums">
              {formatMoney(subtotalPaise, currency)}
            </span>
          </div>
          {totalSavingsPaise > 0 && (
            <div className="flex items-center justify-between text-[var(--ok)]">
              <span>Promo savings ({appliedCoupon?.code})</span>
              <span className="font-mono font-semibold tabular-nums">
                -{formatMoney(totalSavingsPaise, currency)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">
              Shipping ({selectedMethod ? selectedMethod.name : "Verify PIN"})
            </span>
            <span className="font-mono tabular-nums">
              {selectedMethod
                ? netShippingPaise === 0
                  ? "Free"
                  : formatMoney(netShippingPaise, currency)
                : "—"}
            </span>
          </div>
          <div className="pt-3 border-t border-[var(--border)] flex items-baseline justify-between text-base">
            <span className="font-display font-bold text-lg text-[var(--ink)]">
              Total payable
            </span>
            <span className="font-display font-bold text-2xl font-mono tabular-nums text-[var(--ink)]">
              {formatMoney(totalPaise, currency)}
            </span>
          </div>
        </div>

        <Button
          type="submit"
          variant="accent"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={!pinValidation?.serviceable || !selectedMethod}
        >
          Place custom print order
        </Button>

        <a
          href={buildWhatsAppUrl(
            config.contact,
            buildCartEnquiryMessage({
              businessName: config.brand.businessName,
              items: items.map((item) => ({
                name: item.name,
                variantName: item.variantName,
                colorName: item.colorName,
                quantity: item.quantity,
                lineTotalFormatted: formatMoney(
                  item.unitPricePaise * item.quantity,
                  currency
                ),
                customizations: item.customizations.map((c) => ({
                  label: c.label,
                  displayValue: c.displayValue,
                })),
              })),
              subtotalFormatted: formatMoney(subtotalPaise, currency),
              pincode: pincode.trim() || undefined,
            })
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full"
        >
          <Button type="button" variant="whatsapp-outline" size="md" fullWidth>
            <IconWhatsApp size={17} />
            <span>Send this cart on WhatsApp</span>
          </Button>
        </a>
      </aside>
    </form>
  );
}
