"use client";

import React, { useCallback, useEffect, useState } from "react";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Select, Switch, Textarea } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { IconMegaphone, IconPlus, IconTag } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface BannerRow {
  id: string;
  title: string;
  badge: string;
  couponCode: string;
  ctaLabel: string;
  ctaUrl: string;
  placement: "top_bar" | "hero_strip" | "checkout_notice";
  tone: "dark" | "accent" | "emerald" | "gold" | "custom";
  bgColor: string;
  textColor: string;
  startsAt: string | null;
  endsAt: string | null;
  showCountdown: boolean;
  dismissible: boolean;
  sortOrder: number;
  active: boolean;
}

interface CouponRow {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: "percent" | "fixed" | "free_shipping";
  discountValue: number;
  maxDiscountPaise: number | null;
  minOrderPaise: number;
  startsAt: string | null;
  endsAt: string | null;
  maxTotalUses: number | null;
  usedCount: number;
  maxUsesPerUser: number | null;
  firstOrderOnly: boolean;
  culturalOnly: boolean;
  applicableCategoryIds: string[];
  applicableProductIds: string[];
  autoApply: boolean;
  showInCheckout: boolean;
  active: boolean;
}

interface RedemptionRow {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerPhone: string;
  discountPaise: number;
  createdAt: string;
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminPromotionsPage() {
  const [tab, setTab] = useState("banners");
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [selectedBannerIds, setSelectedBannerIds] = useState<string[]>([]);
  const [selectedCouponIds, setSelectedCouponIds] = useState<string[]>([]);

  // Banner modal state
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState("");
  const [bBadge, setBBadge] = useState("");
  const [bCouponCode, setBCouponCode] = useState("");
  const [bCtaLabel, setBCtaLabel] = useState("");
  const [bCtaUrl, setBCtaUrl] = useState("");
  const [bPlacement, setBPlacement] = useState<BannerRow["placement"]>("top_bar");
  const [bTone, setBTone] = useState<BannerRow["tone"]>("dark");
  const [bBgColor, setBBgColor] = useState("#141413");
  const [bTextColor, setBTextColor] = useState("#FFFFFF");
  const [bStartsAt, setBStartsAt] = useState("");
  const [bEndsAt, setBEndsAt] = useState("");
  const [bShowCountdown, setBShowCountdown] = useState(false);
  const [bDismissible, setBDismissible] = useState(true);
  const [bSortOrder, setBSortOrder] = useState("0");
  const [bActive, setBActive] = useState(true);

  // Coupon modal state
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [cCode, setCCode] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cDescription, setCDescription] = useState("");
  const [cType, setCType] = useState<CouponRow["discountType"]>("percent");
  const [cValue, setCValue] = useState("15");
  const [cMaxDiscRupees, setCMaxDiscRupees] = useState("");
  const [cMinOrderRupees, setCMinOrderRupees] = useState("0");
  const [cStartsAt, setCStartsAt] = useState("");
  const [cEndsAt, setCEndsAt] = useState("");
  const [cMaxTotalUses, setCMaxTotalUses] = useState("");
  const [cMaxUsesPerUser, setCMaxUsesPerUser] = useState("");
  const [cFirstOrderOnly, setCFirstOrderOnly] = useState(false);
  const [cCulturalOnly, setCCulturalOnly] = useState(false);
  const [cCategoryIds, setCCategoryIds] = useState<string[]>([]);
  const [cProductIds, setCProductIds] = useState<string[]>([]);
  const [cAutoApply, setCAutoApply] = useState(false);
  const [cShowInCheckout, setCShowInCheckout] = useState(true);
  const [cActive, setCActive] = useState(true);

  // Redemptions Drawer
  const [redemptionCoupon, setRedemptionCoupon] = useState<CouponRow | null>(null);
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [loadingRedemptions, setLoadingRedemptions] = useState(false);

  const load = useCallback(async () => {
    try {
      const [bRes, cRes, catRes, pRes] = await Promise.all([
        fetch("/api/admin/banners"),
        fetch("/api/admin/coupons"),
        fetch("/api/admin/categories"),
        fetch("/api/admin/products"),
      ]);
      if (bRes.ok) {
        const bd = await bRes.json();
        setBanners(bd.banners || []);
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setCoupons(cd.coupons || []);
      }
      if (catRes.ok) {
        const cad = await catRes.json();
        setCategories(
          (cad.categories || []).map((x: { id: string; name: string }) => ({
            id: x.id,
            name: x.name,
          }))
        );
      }
      if (pRes.ok) {
        const pd = await pRes.json();
        setProducts(
          (pd.products || []).map((x: { id: string; name: string }) => ({
            id: x.id,
            name: x.name,
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNewBanner = () => {
    setEditingBannerId(null);
    setBTitle("");
    setBBadge("LIMITED");
    setBCouponCode("");
    setBCtaLabel("Shop now");
    setBCtaUrl("/products");
    setBPlacement("top_bar");
    setBTone("dark");
    setBBgColor("#141413");
    setBTextColor("#FFFFFF");
    setBStartsAt("");
    setBEndsAt("");
    setBShowCountdown(false);
    setBDismissible(true);
    setBSortOrder("0");
    setBActive(true);
    setBannerModalOpen(true);
  };

  const openEditBanner = (b: BannerRow) => {
    setEditingBannerId(b.id);
    setBTitle(b.title);
    setBBadge(b.badge);
    setBCouponCode(b.couponCode);
    setBCtaLabel(b.ctaLabel);
    setBCtaUrl(b.ctaUrl);
    setBPlacement(b.placement);
    setBTone(b.tone);
    setBBgColor(b.bgColor || "#141413");
    setBTextColor(b.textColor || "#FFFFFF");
    setBStartsAt(toLocalDateTimeInput(b.startsAt));
    setBEndsAt(toLocalDateTimeInput(b.endsAt));
    setBShowCountdown(b.showCountdown);
    setBDismissible(b.dismissible);
    setBSortOrder(String(b.sortOrder || 0));
    setBActive(b.active);
    setBannerModalOpen(true);
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: bTitle,
      badge: bBadge,
      couponCode: bCouponCode,
      ctaLabel: bCtaLabel,
      ctaUrl: bCtaUrl,
      placement: bPlacement,
      tone: bTone,
      bgColor: bBgColor,
      textColor: bTextColor,
      startsAt: bStartsAt ? new Date(bStartsAt).toISOString() : "",
      endsAt: bEndsAt ? new Date(bEndsAt).toISOString() : "",
      showCountdown: bShowCountdown,
      dismissible: bDismissible,
      sortOrder: Number(bSortOrder) || 0,
      active: bActive,
    };

    const res = await fetch(
      editingBannerId ? `/api/admin/banners/${editingBannerId}` : "/api/admin/banners",
      {
        method: editingBannerId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Could not save banner" });
      return;
    }
    sileo.success({ title: editingBannerId ? "Banner updated" : "Banner created" });
    setBannerModalOpen(false);
    await load();
  };

  const openNewCoupon = (preset?: string) => {
    setEditingCouponId(null);
    setCCode("");
    setCTitle("");
    setCDescription("");
    setCType("percent");
    setCValue("15");
    setCMaxDiscRupees("");
    setCMinOrderRupees("0");
    setCStartsAt("");
    setCEndsAt("");
    setCMaxTotalUses("");
    setCMaxUsesPerUser("");
    setCFirstOrderOnly(false);
    setCCulturalOnly(false);
    setCCategoryIds([]);
    setCProductIds([]);
    setCAutoApply(false);
    setCShowInCheckout(true);
    setCActive(true);

    if (preset === "first100") {
      setCCode("FIRST100");
      setCTitle("20% Off for First 100 Orders");
      setCDescription("Valid for the first 100 customers. One claim per person.");
      setCType("percent");
      setCValue("20");
      setCMaxDiscRupees("400");
      setCMinOrderRupees("499");
      setCMaxTotalUses("100");
      setCMaxUsesPerUser("1");
      setCFirstOrderOnly(true);
    } else if (preset === "flash") {
      const now = new Date();
      const end = new Date(now.getTime() + 48 * 3600 * 1000);
      setCCode("FLASH48");
      setCTitle("48-Hour Flash Sale");
      setCDescription("Limited-time 15% discount up to ₹300.");
      setCType("percent");
      setCValue("15");
      setCMaxDiscRupees("300");
      setCStartsAt(toLocalDateTimeInput(now.toISOString()));
      setCEndsAt(toLocalDateTimeInput(end.toISOString()));
    } else if (preset === "freeship") {
      setCCode("FREESHIP");
      setCTitle("Free Delivery Across India");
      setCDescription("Waives courier shipping above ₹799.");
      setCType("free_shipping");
      setCValue("0");
      setCMinOrderRupees("799");
    } else if (preset === "cultural") {
      setCCode("HERITAGE15");
      setCTitle("15% Off Cultural & Faith Items");
      setCDescription("Applies to all items featured in the Cultural collection.");
      setCType("percent");
      setCValue("15");
      setCCulturalOnly(true);
    }
    setCouponModalOpen(true);
  };

  const openEditCoupon = (c: CouponRow) => {
    setEditingCouponId(c.id);
    setCCode(c.code);
    setCTitle(c.title);
    setCDescription(c.description);
    setCType(c.discountType);
    setCValue(
      c.discountType === "fixed"
        ? String(c.discountValue / 100)
        : String(c.discountValue)
    );
    setCMaxDiscRupees(c.maxDiscountPaise ? String(c.maxDiscountPaise / 100) : "");
    setCMinOrderRupees(String((c.minOrderPaise || 0) / 100));
    setCStartsAt(toLocalDateTimeInput(c.startsAt));
    setCEndsAt(toLocalDateTimeInput(c.endsAt));
    setCMaxTotalUses(c.maxTotalUses ? String(c.maxTotalUses) : "");
    setCMaxUsesPerUser(c.maxUsesPerUser ? String(c.maxUsesPerUser) : "");
    setCFirstOrderOnly(c.firstOrderOnly);
    setCCulturalOnly(c.culturalOnly);
    setCCategoryIds(c.applicableCategoryIds || []);
    setCProductIds(c.applicableProductIds || []);
    setCAutoApply(c.autoApply);
    setCShowInCheckout(c.showInCheckout);
    setCActive(c.active);
    setCouponModalOpen(true);
  };

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = Number(cValue) || 0;
    const discountValue =
      cType === "fixed" ? Math.round(numVal * 100) : Math.round(numVal);

    const payload = {
      code: cCode,
      title: cTitle,
      description: cDescription,
      discountType: cType,
      discountValue,
      maxDiscountPaise: cMaxDiscRupees
        ? Math.round(Number(cMaxDiscRupees) * 100)
        : null,
      clearMaxDiscount: !cMaxDiscRupees,
      minOrderPaise: Math.round((Number(cMinOrderRupees) || 0) * 100),
      startsAt: cStartsAt ? new Date(cStartsAt).toISOString() : "",
      endsAt: cEndsAt ? new Date(cEndsAt).toISOString() : "",
      maxTotalUses: cMaxTotalUses ? Number(cMaxTotalUses) : null,
      clearMaxTotalUses: !cMaxTotalUses,
      maxUsesPerUser: cMaxUsesPerUser ? Number(cMaxUsesPerUser) : null,
      clearMaxUsesPerUser: !cMaxUsesPerUser,
      firstOrderOnly: cFirstOrderOnly,
      culturalOnly: cCulturalOnly,
      applicableCategoryIds: cCategoryIds,
      applicableProductIds: cProductIds,
      autoApply: cAutoApply,
      showInCheckout: cShowInCheckout,
      active: cActive,
    };

    const res = await fetch(
      editingCouponId ? `/api/admin/coupons/${editingCouponId}` : "/api/admin/coupons",
      {
        method: editingCouponId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Could not save coupon" });
      return;
    }
    sileo.success({ title: editingCouponId ? "Coupon updated" : "Coupon created" });
    setCouponModalOpen(false);
    await load();
  };

  const viewRedemptions = async (c: CouponRow) => {
    setRedemptionCoupon(c);
    setLoadingRedemptions(true);
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`);
      const d = await res.json();
      setRedemptions(d.redemptions || []);
    } finally {
      setLoadingRedemptions(false);
    }
  };

  const runBulk = async (
    entity: "banners" | "coupons",
    ids: string[],
    action: string,
    data?: Record<string, unknown>,
    msg = "Updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, ids, action, data }),
    });
    if (!res.ok) {
      sileo.error({ title: "Bulk action failed" });
      return;
    }
    sileo.success({ title: msg });
    if (action === "delete") {
      if (entity === "banners") setSelectedBannerIds([]);
      if (entity === "coupons") setSelectedCouponIds([]);
    }
    await load();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Announcement banners &amp; sale coupons
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Schedule top announcement strips, countdowns, first-N customer caps, per-user limits, and promo rules.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={openNewBanner}>
            <IconMegaphone size={16} />
            <span>New banner</span>
          </Button>
          <Button variant="accent" onClick={() => openNewCoupon()}>
            <IconPlus size={16} />
            <span>New coupon</span>
          </Button>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "banners", label: `Announcement Banners (${banners.length})` },
          { id: "coupons", label: `Sale Coupons (${coupons.length})` },
        ]}
        activeId={tab}
        onChange={setTab}
      />

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
          Loading promotions…
        </div>
      ) : tab === "banners" ? (
        <div className="space-y-4">
          <BulkActionBar
            count={selectedBannerIds.length}
            onClear={() => setSelectedBannerIds([])}
            onBulkDelete={() =>
              runBulk("banners", selectedBannerIds, "delete", undefined, "Banners deleted")
            }
          >
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulk(
                  "banners",
                  selectedBannerIds,
                  "set_active",
                  { active: true },
                  "Activated banners"
                )
              }
            >
              Activate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulk(
                  "banners",
                  selectedBannerIds,
                  "set_active",
                  { active: false },
                  "Paused banners"
                )
              }
            >
              Pause
            </Button>
          </BulkActionBar>

          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            {banners.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
                No dynamic announcement banners yet. Click &ldquo;New banner&rdquo; to publish a top bar or checkout promo.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {banners.map((b) => {
                  const checked = selectedBannerIds.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedBannerIds((prev) =>
                              e.target.checked
                                ? [...prev, b.id]
                                : prev.filter((x) => x !== b.id)
                            )
                          }
                          aria-label={`Select banner ${b.title}`}
                          className="mt-1 accent-[var(--accent)]"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={b.active ? "ok" : "neutral"}>
                              {b.active ? "Live" : "Paused"}
                            </Badge>
                            <Badge tone="neutral">{b.placement.replace(/_/g, " ")}</Badge>
                            {b.badge && <Badge tone="accent">{b.badge}</Badge>}
                            {b.couponCode && (
                              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)]">
                                {b.couponCode}
                              </span>
                            )}
                            {b.showCountdown && (
                              <span className="text-[11px] font-mono text-[var(--accent)]">
                                Countdown timer
                              </span>
                            )}
                          </div>
                          <div className="font-medium text-sm text-[var(--ink)]">
                            {b.title}
                          </div>
                          {(b.startsAt || b.endsAt) && (
                            <div className="text-xs text-[var(--ink-muted)] font-mono">
                              {b.startsAt ? `From ${new Date(b.startsAt).toLocaleString()}` : "Immediate"}
                              {" → "}
                              {b.endsAt ? new Date(b.endsAt).toLocaleString() : "No end"}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <Switch
                          checked={b.active}
                          onChange={async (val) => {
                            await fetch(`/api/admin/banners/${b.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ active: val }),
                            });
                            await load();
                          }}
                          label={b.active ? "On" : "Off"}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditBanner(b)}
                        >
                          Edit
                        </Button>
                        <QuickDeleteButton
                          onConfirm={async () => {
                            await fetch(`/api/admin/banners/${b.id}`, {
                              method: "DELETE",
                            });
                            sileo.success({ title: "Banner deleted" });
                            await load();
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Quick-create a coupon template:
            </span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => openNewCoupon("first100")}>
                First 100 Users (20% Off)
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openNewCoupon("flash")}>
                48h Flash Time Sale
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openNewCoupon("freeship")}>
                Free Shipping Offer
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openNewCoupon("cultural")}>
                Cultural Festive Sale
              </Button>
            </div>
          </div>

          <BulkActionBar
            count={selectedCouponIds.length}
            onClear={() => setSelectedCouponIds([])}
            onBulkDelete={() =>
              runBulk("coupons", selectedCouponIds, "delete", undefined, "Coupons deleted")
            }
          >
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulk(
                  "coupons",
                  selectedCouponIds,
                  "set_active",
                  { active: true },
                  "Activated coupons"
                )
              }
            >
              Activate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulk(
                  "coupons",
                  selectedCouponIds,
                  "set_active",
                  { active: false },
                  "Paused coupons"
                )
              }
            >
              Pause
            </Button>
          </BulkActionBar>

          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            {coupons.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
                No sale coupons configured yet. Pick a template above or click &ldquo;New coupon&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {coupons.map((c) => {
                  const checked = selectedCouponIds.includes(c.id);
                  const valueBadge =
                    c.discountType === "percent"
                      ? `${c.discountValue}% OFF`
                      : c.discountType === "fixed"
                      ? `${formatMoney(c.discountValue)} OFF`
                      : "FREE SHIPPING";
                  const pctUsed = c.maxTotalUses
                    ? Math.min(100, Math.round((c.usedCount / c.maxTotalUses) * 100))
                    : null;
                  return (
                    <div
                      key={c.id}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedCouponIds((prev) =>
                              e.target.checked
                                ? [...prev, c.id]
                                : prev.filter((x) => x !== c.id)
                            )
                          }
                          aria-label={`Select coupon ${c.code}`}
                          className="mt-1 accent-[var(--accent)]"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded bg-[var(--surface-dark)] text-white inline-flex items-center gap-1.5">
                              <IconTag size={12} />
                              {c.code}
                            </span>
                            <Badge tone="accent">{valueBadge}</Badge>
                            <Badge tone={c.active ? "ok" : "neutral"}>
                              {c.active ? "Active" : "Paused"}
                            </Badge>
                            {c.firstOrderOnly && <Badge tone="neutral">1st order only</Badge>}
                            {c.culturalOnly && <Badge tone="neutral">Cultural only</Badge>}
                            {c.maxUsesPerUser && (
                              <Badge tone="neutral">{c.maxUsesPerUser}/user</Badge>
                            )}
                            {c.autoApply && <Badge tone="ok">Auto-apply</Badge>}
                          </div>

                          <div className="text-sm font-medium text-[var(--ink)]">
                            {c.title}
                            {c.description ? (
                              <span className="text-[var(--ink-muted)] font-normal">
                                {" "}
                                · {c.description}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)] font-mono">
                            <span>
                              Used: {c.usedCount}
                              {c.maxTotalUses ? ` / ${c.maxTotalUses}` : " (unlimited)"}
                            </span>
                            {c.minOrderPaise > 0 && (
                              <span>Min {formatMoney(c.minOrderPaise)}</span>
                            )}
                            {c.endsAt && (
                              <span>Ends {new Date(c.endsAt).toLocaleString()}</span>
                            )}
                          </div>

                          {pctUsed !== null && (
                            <div className="w-full max-w-xs h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent)]"
                                style={{ width: `${pctUsed}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Switch
                          checked={c.active}
                          onChange={async (val) => {
                            await fetch(`/api/admin/coupons/${c.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ active: val }),
                            });
                            await load();
                          }}
                          label={c.active ? "On" : "Off"}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void viewRedemptions(c)}
                        >
                          Redemptions
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditCoupon(c)}
                        >
                          Edit
                        </Button>
                        <QuickDeleteButton
                          onConfirm={async () => {
                            await fetch(`/api/admin/coupons/${c.id}`, {
                              method: "DELETE",
                            });
                            sileo.success({ title: "Coupon deleted" });
                            await load();
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Banner Modal */}
      <Modal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        title={editingBannerId ? "Edit Announcement Banner" : "Create Announcement Banner"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={saveBanner} className="space-y-4">
          <div
            style={
              bTone === "custom"
                ? { backgroundColor: bBgColor, color: bTextColor }
                : undefined
            }
            className={`rounded-[var(--radius-sm)] px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
              bTone === "accent"
                ? "bg-[var(--accent)] text-white"
                : bTone === "emerald"
                ? "bg-[#114232] text-white"
                : bTone === "gold"
                ? "bg-[#C98A1A] text-[#141413]"
                : bTone === "dark"
                ? "bg-[var(--surface-dark)] text-white"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              {bBadge && (
                <span className="px-2 py-0.5 rounded-full bg-white/15 font-mono text-[10px] uppercase">
                  {bBadge}
                </span>
              )}
              <span className="font-medium">
                {bTitle || "Your announcement message preview"}
              </span>
              {bCouponCode && (
                <span className="font-mono font-bold px-2 py-0.5 rounded border border-dashed border-current/45">
                  {bCouponCode.toUpperCase()}
                </span>
              )}
            </div>
            {bCtaLabel && <span className="underline">{bCtaLabel} &rarr;</span>}
          </div>

          <Input
            label="Headline text"
            required
            value={bTitle}
            onChange={(e) => setBTitle(e.target.value)}
            placeholder="First 100 orders get 20% off custom 3D gifts & plaques"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Badge pill (optional)"
              value={bBadge}
              onChange={(e) => setBBadge(e.target.value)}
              placeholder="FLASH SALE"
            />
            <Input
              label="Promo code pill (optional)"
              value={bCouponCode}
              onChange={(e) => setBCouponCode(e.target.value.toUpperCase())}
              placeholder="FIRST100"
              className="font-mono uppercase"
            />
            <Input
              label="Sort order"
              type="number"
              value={bSortOrder}
              onChange={(e) => setBSortOrder(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="CTA link label (optional)"
              value={bCtaLabel}
              onChange={(e) => setBCtaLabel(e.target.value)}
              placeholder="Explore Cultural"
            />
            <Input
              label="CTA destination URL"
              value={bCtaUrl}
              onChange={(e) => setBCtaUrl(e.target.value)}
              placeholder="/cultural"
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Placement"
              value={bPlacement}
              onChange={(e) =>
                setBPlacement(e.target.value as BannerRow["placement"])
              }
            >
              <option value="top_bar">Top Navbar Announcement Strip</option>
              <option value="hero_strip">Above Page Hero Banner</option>
              <option value="checkout_notice">Checkout Promo Notice</option>
            </Select>
            <Select
              label="Color tone"
              value={bTone}
              onChange={(e) => setBTone(e.target.value as BannerRow["tone"])}
            >
              <option value="dark">Charcoal Dark</option>
              <option value="accent">Signal Vermilion Accent</option>
              <option value="emerald">Emerald Green</option>
              <option value="gold">Warm Amber Gold</option>
              <option value="custom">Custom Hex Colors</option>
            </Select>
          </div>

          {bTone === "custom" && (
            <div className="grid grid-cols-2 gap-4 p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)]">
              <label className="flex items-center justify-between text-xs font-medium">
                <span>Background</span>
                <input
                  type="color"
                  value={bBgColor}
                  onChange={(e) => setBBgColor(e.target.value)}
                  className="w-10 h-8 rounded border cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-medium">
                <span>Text Color</span>
                <input
                  type="color"
                  value={bTextColor}
                  onChange={(e) => setBTextColor(e.target.value)}
                  className="w-10 h-8 rounded border cursor-pointer"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Start schedule (optional)"
              type="datetime-local"
              value={bStartsAt}
              onChange={(e) => setBStartsAt(e.target.value)}
            />
            <Input
              label="End schedule (optional)"
              type="datetime-local"
              value={bEndsAt}
              onChange={(e) => setBEndsAt(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <Switch
              checked={bShowCountdown}
              onChange={setBShowCountdown}
              label="Live countdown"
            />
            <Switch
              checked={bDismissible}
              onChange={setBDismissible}
              label="User dismissible"
            />
            <Switch checked={bActive} onChange={setBActive} label="Active now" />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBannerModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              {editingBannerId ? "Update banner" : "Publish banner"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Coupon Modal */}
      <Modal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        title={editingCouponId ? "Edit Sale Coupon" : "Create Dynamic Sale Coupon"}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={saveCoupon} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Promo Code"
              required
              value={cCode}
              onChange={(e) => setCCode(e.target.value.toUpperCase())}
              placeholder="FIRST100"
              className="font-mono uppercase"
            />
            <Input
              label="Offer Title"
              required
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="20% Off for First 100 Orders"
            />
          </div>

          <Textarea
            label="Customer-facing description"
            rows={2}
            value={cDescription}
            onChange={(e) => setCDescription(e.target.value)}
            placeholder="Shown below available promo codes at checkout"
          />

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select
              label="Discount Type"
              value={cType}
              onChange={(e) =>
                setCType(e.target.value as CouponRow["discountType"])
              }
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed Amount (INR)</option>
              <option value="free_shipping">Free Shipping</option>
            </Select>

            {cType !== "free_shipping" && (
              <Input
                label={cType === "percent" ? "Percent (%)" : "Amount (INR)"}
                type="number"
                min={1}
                max={cType === "percent" ? 100 : undefined}
                required
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
                className="font-mono"
              />
            )}

            {cType === "percent" && (
              <Input
                label="Max cap (INR, opt)"
                type="number"
                value={cMaxDiscRupees}
                onChange={(e) => setCMaxDiscRupees(e.target.value)}
                placeholder="No cap"
                className="font-mono"
              />
            )}

            <Input
              label="Min order (INR)"
              type="number"
              value={cMinOrderRupees}
              onChange={(e) => setCMinOrderRupees(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              label="Max total claims (e.g. 100)"
              type="number"
              min={1}
              value={cMaxTotalUses}
              onChange={(e) => setCMaxTotalUses(e.target.value)}
              placeholder="Unlimited"
              className="font-mono"
            />
            <Input
              label="Limit per user (email/phone)"
              type="number"
              min={1}
              value={cMaxUsesPerUser}
              onChange={(e) => setCMaxUsesPerUser(e.target.value)}
              placeholder="Unlimited"
              className="font-mono"
            />
            <Input
              label="Starts at (optional)"
              type="datetime-local"
              value={cStartsAt}
              onChange={(e) => setCStartsAt(e.target.value)}
            />
            <Input
              label="Expires at (optional)"
              type="datetime-local"
              value={cEndsAt}
              onChange={(e) => setCEndsAt(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            <Switch
              checked={cFirstOrderOnly}
              onChange={setCFirstOrderOnly}
              label="First order only"
            />
            <Switch
              checked={cCulturalOnly}
              onChange={setCCulturalOnly}
              label="Cultural products only"
            />
            <Switch
              checked={cAutoApply}
              onChange={setCAutoApply}
              label="Auto-apply in checkout"
            />
            <Switch
              checked={cShowInCheckout}
              onChange={setCShowInCheckout}
              label="Advertise in checkout"
            />
            <Switch checked={cActive} onChange={setCActive} label="Coupon active" />
          </div>

          {categories.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Restrict to categories (leave empty for all)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const sel = cCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setCCategoryIds((prev) =>
                          sel ? prev.filter((x) => x !== cat.id) : [...prev, cat.id]
                        )
                      }
                      className={`text-xs px-2.5 py-1 rounded-full border cursor-pointer ${
                        sel
                          ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                          : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)]"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {products.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Restrict to specific products (leave empty for all)
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {products.map((p) => {
                  const sel = cProductIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setCProductIds((prev) =>
                          sel ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                      className={`text-xs px-2.5 py-1 rounded-full border cursor-pointer ${
                        sel
                          ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                          : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)]"
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCouponModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              {editingCouponId ? "Save coupon" : "Create coupon"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Redemption History Drawer */}
      <Drawer
        open={Boolean(redemptionCoupon)}
        onClose={() => setRedemptionCoupon(null)}
        title={redemptionCoupon ? `${redemptionCoupon.code} Redemptions` : "Redemptions"}
        subtitle={
          redemptionCoupon
            ? `${redemptionCoupon.usedCount} total claims${
                redemptionCoupon.maxTotalUses
                  ? ` out of ${redemptionCoupon.maxTotalUses}`
                  : ""
              }`
            : undefined
        }
      >
        {loadingRedemptions ? (
          <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
            Loading redemption log…
          </div>
        ) : redemptions.length === 0 ? (
          <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
            No customers have claimed this coupon yet.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {redemptions.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-mono font-semibold text-[var(--ink)]">
                    {r.orderNumber}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    {r.customerEmail || r.customerPhone || "Guest"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-[var(--ok)]">
                    -{formatMoney(r.discountPaise)}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
