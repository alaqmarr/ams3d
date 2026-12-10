"use client";

import React, { useCallback, useEffect, useState } from "react";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Select, Switch, Textarea } from "@/components/ui/Fields";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { Modal } from "@/components/ui/Modal";
import { Badge, EmptyState } from "@/components/ui/Primitives";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Tabs } from "@/components/ui/Tabs";
import {
  IconCopy,
  IconExternalLink,
  IconGlobe,
  IconPlus,
  IconRefresh,
  IconTag,
} from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface HighlightItem {
  title: string;
  description: string;
  metric: string;
}

interface TestimonialItem {
  author: string;
  role: string;
  quote: string;
  rating: number;
}

interface FaqItem {
  question: string;
  answer: string;
}

interface DomainStatusReport {
  host: string;
  rootDomain: string;
  serverIp: string;
  checkedAt: string;
  dnsResolved: boolean;
  dnsIps: string[];
  dnsCname: string;
  dnsMatchesServer: boolean;
  wildcardDnsDetected: boolean;
  dnsLatencyMs: number;
  dnsError: string;
  sslValid: boolean;
  sslWildcard: boolean;
  sslIssuer: string;
  sslSubject: string;
  sslExpiresAt: string;
  sslDaysRemaining: number;
  sslError: string;
  httpStatus: number;
  httpLatencyMs: number;
  routedToMicrosite: boolean;
  httpError: string;
  overallStatus: "live" | "ssl_pending" | "misrouted" | "dns_missing" | "inactive";
  summary: string;
}

interface MicrositeRow {
  id: string;
  productId: string;
  productName?: string;
  productSlug?: string;
  productSku?: string;
  productPricePaise?: number;
  productImageUrl?: string;
  subdomain: string;
  customDomain: string;
  title: string;
  eyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  storyHeading: string;
  storyBody: string;
  highlights: HighlightItem[];
  testimonials: TestimonialItem[];
  faqs: FaqItem[];
  themeAccent: string;
  themeBg: string;
  themeSurfaceDark: string;
  promoBannerText: string;
  promoBadge: string;
  promoCouponCode: string;
  promoEndsAt: string | null;
  whatsappPrefill: string;
  showMainStoreLink: boolean;
  seoTitle: string;
  seoDescription: string;
  lastDomainCheck: DomainStatusReport | null;
  lastDomainCheckedAt: string | null;
  active: boolean;
}

interface ProductOption {
  id: string;
  name: string;
  slug: string;
  sku: string;
  basePricePaise: number;
  shortDescription?: string;
  images?: Array<{ url: string }>;
}

interface CouponSummary {
  id: string;
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  active: boolean;
}

interface MiniStats {
  views: number;
  orders: number;
  revenuePaise: number;
}

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function statusBadgeTone(
  status?: string
): "ok" | "warn" | "danger" | "info" | "neutral" {
  switch (status) {
    case "live":
      return "ok";
    case "ssl_pending":
    case "misrouted":
      return "warn";
    case "dns_missing":
      return "danger";
    default:
      return "neutral";
  }
}

function statusLabel(status?: string): string {
  switch (status) {
    case "live":
      return "Live & HTTPS Ready";
    case "ssl_pending":
      return "SSL Pending";
    case "misrouted":
      return "Nginx Reload Needed";
    case "dns_missing":
      return "DNS Not Pointing";
    case "inactive":
      return "Paused";
    default:
      return "Not Checked Yet";
  }
}

export default function AdminMicrositesPage() {
  const [microsites, setMicrosites] = useState<MicrositeRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [coupons, setCoupons] = useState<CouponSummary[]>([]);
  const [rootDomain, setRootDomain] = useState("ams4printing.com");
  const [serverIp, setServerIp] = useState("");
  const [stats7d, setStats7d] = useState<Record<string, MiniStats>>({});
  const [loading, setLoading] = useState(true);

  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [sslModal, setSslModal] = useState<{
    open: boolean;
    host: string;
    message: string;
    wildcardCmd: string;
    singleCmd: string;
    report: DomainStatusReport | null;
  } | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editTab, setEditTab] = useState("domain");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [productId, setProductId] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [active, setActive] = useState(true);
  const [showMainStoreLink, setShowMainStoreLink] = useState(true);

  const [title, setTitle] = useState("");
  const [eyebrow, setEyebrow] = useState("Featured Print");
  const [heroHeadline, setHeroHeadline] = useState("");
  const [heroSubheadline, setHeroSubheadline] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [storyHeading, setStoryHeading] = useState("Built with care for everyday use");
  const [storyBody, setStoryBody] = useState("");
  const [themeAccent, setThemeAccent] = useState("#EA5B0C");
  const [themeBg, setThemeBg] = useState("#F6F4EF");
  const [themeSurfaceDark, setThemeSurfaceDark] = useState("#141413");

  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);

  const [promoBannerText, setPromoBannerText] = useState("");
  const [promoBadge, setPromoBadge] = useState("");
  const [promoCouponCode, setPromoCouponCode] = useState("");
  const [promoEndsAt, setPromoEndsAt] = useState("");
  const [whatsappPrefill, setWhatsappPrefill] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");

  // Inline dedicated coupon creator
  const [quickCode, setQuickCode] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState<"percent" | "fixed">("percent");
  const [quickValue, setQuickValue] = useState("15");
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [msRes, prodRes, coupRes] = await Promise.all([
        fetch("/api/admin/microsites"),
        fetch("/api/admin/products"),
        fetch("/api/admin/coupons"),
      ]);
      if (msRes.ok) {
        const d = await msRes.json();
        setMicrosites(d.microsites || []);
        if (d.rootDomain) setRootDomain(d.rootDomain);
        if (d.serverIp) setServerIp(d.serverIp);
        setStats7d(d.stats7d || {});
      }
      if (prodRes.ok) {
        const pd = await prodRes.json();
        setProducts(pd.products || []);
      }
      if (coupRes.ok) {
        const cd = await coupRes.json();
        setCoupons(cd.coupons || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const applyProductDefaults = (pid: string) => {
    setProductId(pid);
    const p = products.find((x) => x.id === pid);
    if (!p) return;
    if (!heroHeadline) setHeroHeadline(p.name);
    if (!title) setTitle(p.name);
    if (!heroSubheadline && p.shortDescription) setHeroSubheadline(p.shortDescription);
    if (!heroImageUrl && p.images?.[0]?.url) setHeroImageUrl(p.images[0].url);
    if (!subdomain) {
      const words = p.slug
        .split("-")
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 8);
      if (words.length >= 2) setSubdomain(words);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setEditTab("domain");
    const firstProd = products[0];
    setProductId(firstProd?.id || "");
    setSubdomain("");
    setCustomDomain("");
    setActive(true);
    setShowMainStoreLink(true);
    setTitle(firstProd?.name || "");
    setEyebrow("Featured Print");
    setHeroHeadline(firstProd?.name || "");
    setHeroSubheadline(firstProd?.shortDescription || "");
    setHeroImageUrl(firstProd?.images?.[0]?.url || "");
    setStoryHeading("Made to order with clean multi-color detail");
    setStoryBody("");
    setThemeAccent("#EA5B0C");
    setThemeBg("#F6F4EF");
    setThemeSurfaceDark("#141413");
    setHighlights([
      {
        title: "Smooth 0.12 mm finish",
        metric: "Fine detail",
        description: "Crisp raised lettering and clean walls that look great up close.",
      },
      {
        title: "Fused multi-color print",
        metric: "Zero paint",
        description: "Colors are printed directly into the part so they never peel.",
      },
      {
        title: "Made in India",
        metric: "2 to 4 days",
        description: "Printed fresh to your specs and packed safely in foam.",
      },
    ]);
    setTestimonials([]);
    setFaqs([]);
    setPromoBannerText("");
    setPromoBadge("Special Offer");
    setPromoCouponCode("");
    setPromoEndsAt("");
    setWhatsappPrefill("");
    setSeoTitle("");
    setSeoDescription("");
    setModalOpen(true);
  };

  const openEdit = (ms: MicrositeRow) => {
    setEditingId(ms.id);
    setEditTab("domain");
    setProductId(ms.productId);
    setSubdomain(ms.subdomain);
    setCustomDomain(ms.customDomain || "");
    setActive(ms.active);
    setShowMainStoreLink(ms.showMainStoreLink);
    setTitle(ms.title);
    setEyebrow(ms.eyebrow);
    setHeroHeadline(ms.heroHeadline);
    setHeroSubheadline(ms.heroSubheadline);
    setHeroImageUrl(ms.heroImageUrl);
    setStoryHeading(ms.storyHeading);
    setStoryBody(ms.storyBody);
    setThemeAccent(ms.themeAccent || "#EA5B0C");
    setThemeBg(ms.themeBg || "#F6F4EF");
    setThemeSurfaceDark(ms.themeSurfaceDark || "#141413");
    setHighlights(ms.highlights || []);
    setTestimonials(ms.testimonials || []);
    setFaqs(ms.faqs || []);
    setPromoBannerText(ms.promoBannerText || "");
    setPromoBadge(ms.promoBadge || "");
    setPromoCouponCode(ms.promoCouponCode || "");
    setPromoEndsAt(toLocalDateTimeInput(ms.promoEndsAt));
    setWhatsappPrefill(ms.whatsappPrefill || "");
    setSeoTitle(ms.seoTitle || "");
    setSeoDescription(ms.seoDescription || "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        productId,
        subdomain: subdomain.trim().toLowerCase(),
        customDomain: customDomain.trim().toLowerCase(),
        active,
        showMainStoreLink,
        title: title.trim(),
        eyebrow: eyebrow.trim(),
        heroHeadline: heroHeadline.trim(),
        heroSubheadline: heroSubheadline.trim(),
        heroImageUrl: heroImageUrl.trim(),
        storyHeading: storyHeading.trim(),
        storyBody: storyBody.trim(),
        themeAccent,
        themeBg,
        themeSurfaceDark,
        highlights: highlights.filter((h) => h.title.trim()),
        testimonials: testimonials.filter((t) => t.quote.trim()),
        faqs: faqs.filter((f) => f.question.trim()),
        promoBannerText: promoBannerText.trim(),
        promoBadge: promoBadge.trim(),
        promoCouponCode: promoCouponCode.trim().toUpperCase(),
        promoEndsAt: promoEndsAt ? new Date(promoEndsAt).toISOString() : null,
        whatsappPrefill: whatsappPrefill.trim(),
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
      };

      const url = editingId
        ? `/api/admin/microsites/${editingId}`
        : "/api/admin/microsites";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not save hero page" });
        return;
      }

      sileo.success({
        title: editingId ? "Hero domain updated" : "Hero domain created",
        description: `${data.microsite.subdomain}.${rootDomain} is ready`,
      });
      setModalOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const checkLiveStatus = async (ms: MicrositeRow) => {
    setCheckingId(ms.id);
    try {
      const res = await fetch(`/api/admin/microsites/${ms.id}/domain-status`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setMicrosites((prev) =>
          prev.map((row) =>
            row.id === ms.id
              ? {
                  ...row,
                  lastDomainCheck: data.report,
                  lastDomainCheckedAt: data.report.checkedAt,
                }
              : row
          )
        );
        sileo.info({
          title: `${data.report.host}: ${statusLabel(data.report.overallStatus)}`,
          description: data.report.summary,
        });
      }
    } finally {
      setCheckingId(null);
    }
  };

  const checkOrProvisionSsl = async (ms: MicrositeRow) => {
    setCheckingId(ms.id);
    try {
      const res = await fetch(`/api/admin/microsites/${ms.id}/provision-ssl`, {
        method: "POST",
      });
      const data = await res.json();
      setSslModal({
        open: true,
        host: ms.customDomain || `${ms.subdomain}.${rootDomain}`,
        message: data.message || "",
        wildcardCmd:
          data.wildcardCmd ||
          `cd ~/ams3d && sudo ./deploy/setup-wildcard-ssl.sh --cloudflare`,
        singleCmd:
          data.singleCmd ||
          `cd ~/ams3d && sudo ./deploy/setup-wildcard-ssl.sh --subdomain ${ms.subdomain}`,
        report: data.report || ms.lastDomainCheck,
      });
      if (data.report) {
        await loadAll();
      }
    } finally {
      setCheckingId(null);
    }
  };

  const handleToggleActive = async (ms: MicrositeRow) => {
    const res = await fetch(`/api/admin/microsites/${ms.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !ms.active }),
    });
    if (res.ok) {
      await loadAll();
      sileo.info({
        title: !ms.active ? "Hero page activated" : "Hero page paused",
      });
    }
  };

  const createDedicatedCoupon = async () => {
    const cleanCode = quickCode.trim().toUpperCase();
    const numVal = Number(quickValue);
    if (!cleanCode || !productId || !Number.isFinite(numVal) || numVal <= 0) {
      sileo.warning({ title: "Enter coupon code and discount value" });
      return;
    }
    setCreatingCoupon(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          title: quickTitle.trim() || `${cleanCode} Hero Offer`,
          description: "Special offer valid only on this featured product.",
          discountType: quickType,
          discountValue:
            quickType === "fixed" ? Math.round(numVal * 100) : Math.round(numVal),
          applicableProductIds: [productId],
          autoApply: true,
          showInCheckout: true,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not create coupon" });
        return;
      }
      setPromoCouponCode(data.coupon.code);
      if (!promoBannerText) {
        setPromoBannerText(
          `${data.coupon.title} · Use code ${data.coupon.code} at checkout`
        );
      }
      setQuickCode("");
      setQuickTitle("");
      setCoupons((prev) => [data.coupon, ...prev]);
      sileo.success({
        title: `Coupon ${data.coupon.code} linked to this product`,
      });
    } finally {
      setCreatingCoupon(false);
    }
  };

  const wildcardReadyCount = microsites.filter(
    (m) => m.lastDomainCheck?.overallStatus === "live"
  ).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Hero Product Domains
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Launch standalone product pages on custom subdomains like{" "}
            <span className="font-mono text-[var(--ink)]">
              fmb.{rootDomain}
            </span>{" "}
            with their own theme, offers, and live SSL status.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => void loadAll()}>
            <IconRefresh size={15} />
            <span>Refresh</span>
          </Button>
          <Button variant="accent" size="md" onClick={openCreate}>
            <IconPlus size={16} />
            <span>New Hero Domain</span>
          </Button>
        </div>
      </div>

      {/* Wildcard DNS & Auto-SSL Guide Card */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-dark)] text-[var(--ink-on-dark)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F7A36A]">
              <IconGlobe size={14} />
              Wildcard Routing: *.{rootDomain}
            </span>
            {serverIp && (
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/10 text-white">
                Server IP: {serverIp}
              </span>
            )}
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/10 text-white">
              {wildcardReadyCount}/{microsites.length} live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--ink-on-dark-muted)]">
            Point a single wildcard <strong className="text-white">A record (*)</strong> to{" "}
            <span className="font-mono text-white">{serverIp || "your server IP"}</span>{" "}
            and run the wildcard Auto-SSL command once on your Ubuntu server so every new subdomain gets HTTPS automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const cmd = `cd ~/ams3d && sudo ./deploy/setup-wildcard-ssl.sh --cloudflare`;
              navigator.clipboard?.writeText(cmd);
              sileo.success({ title: "Copied wildcard Auto-SSL command" });
            }}
            className="btn-press min-h-[38px] px-3.5 rounded-[var(--radius-md)] border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-mono text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <IconCopy size={13} />
            <span>Copy Wildcard SSL Command</span>
          </button>
        </div>
      </div>

      {/* Microsites List */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[var(--ink-muted)] border border-[var(--border)] rounded-[var(--radius-lg)] bg-[var(--surface)]">
          Loading hero domains...
        </div>
      ) : microsites.length === 0 ? (
        <EmptyState
          icon={<IconGlobe size={24} />}
          title="No hero product domains yet"
          description="Create a dedicated subdomain like fmb.ams4printing.com for your flagship product with its own promo banner, coupon, and analytics."
          action={
            <Button variant="accent" onClick={openCreate}>
              <IconPlus size={16} />
              <span>Create First Hero Domain</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {microsites.map((ms) => {
            const fullHost = ms.customDomain || `${ms.subdomain}.${rootDomain}`;
            const rep = ms.lastDomainCheck;
            const st = stats7d[ms.id] || { views: 0, orders: 0, revenuePaise: 0 };
            const isChecking = checkingId === ms.id;

            return (
              <div
                key={ms.id}
                className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] flex flex-col gap-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <img
                      src={
                        ms.heroImageUrl ||
                        ms.productImageUrl ||
                        "/showcase/desk-nameplate.jpg"
                      }
                      alt={ms.heroHeadline || ms.productName || ms.subdomain}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-[var(--radius-md)] object-cover border border-[var(--border)] bg-[var(--surface-subtle)] shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display font-bold text-lg sm:text-xl text-[var(--ink)] truncate">
                          {fullHost}
                        </h2>
                        <Badge tone={statusBadgeTone(ms.active ? rep?.overallStatus : "inactive")}>
                          {ms.active ? statusLabel(rep?.overallStatus) : "Paused"}
                        </Badge>
                        {ms.promoCouponCode && (
                          <Badge tone="accent">Code: {ms.promoCouponCode}</Badge>
                        )}
                      </div>
                      <div className="text-sm text-[var(--ink-muted)]">
                        Linked product:{" "}
                        <strong className="text-[var(--ink)]">
                          {ms.productName || ms.productId}
                        </strong>{" "}
                        {ms.productPricePaise
                          ? `(${formatMoney(ms.productPricePaise)})`
                          : ""}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)] font-mono pt-0.5">
                        <span>7d Views: {st.views}</span>
                        <span>7d Orders: {st.orders}</span>
                        <span>7d Sales: {formatMoney(st.revenuePaise)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`/p/${ms.subdomain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press min-h-[36px] px-3 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--surface-subtle)]"
                    >
                      <span>Preview</span>
                      <IconExternalLink size={12} />
                    </a>
                    <a
                      href={`https://${fullHost}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press min-h-[36px] px-3 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--surface-subtle)]"
                    >
                      <span>Open Live</span>
                      <IconExternalLink size={12} />
                    </a>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={isChecking}
                      onClick={() => void checkLiveStatus(ms)}
                    >
                      <IconRefresh size={13} />
                      <span>Check Domain</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void checkOrProvisionSsl(ms)}
                    >
                      <span>SSL Setup</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(ms)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggleActive(ms)}
                    >
                      {ms.active ? "Pause" : "Resume"}
                    </Button>
                    <QuickDeleteButton
                      label={fullHost}
                      onConfirm={async () => {
                        const res = await fetch(`/api/admin/microsites/${ms.id}`, {
                          method: "DELETE",
                        });
                        if (res.ok) {
                          await loadAll();
                          sileo.success({ title: `Deleted ${fullHost}` });
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Real-time Domain Diagnostics Strip */}
                <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-[var(--ink-muted)]">DNS Record</div>
                    <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">
                      {!rep
                        ? "Pending check"
                        : rep.dnsResolved
                        ? `${rep.dnsIps[0]} (${rep.dnsLatencyMs} ms)`
                        : "Not resolving"}
                    </div>
                    {rep?.wildcardDnsDetected && (
                      <div className="text-[11px] text-[var(--ok)]">
                        Wildcard DNS active
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[var(--ink-muted)]">SSL Certificate</div>
                    <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">
                      {!rep
                        ? "Pending check"
                        : rep.sslValid
                        ? `Valid · ${rep.sslDaysRemaining}d left`
                        : "Not issued / invalid"}
                    </div>
                    {rep?.sslWildcard && (
                      <div className="text-[11px] text-[var(--ok)]">
                        Covered by *.{rep.rootDomain}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[var(--ink-muted)]">Live Routing</div>
                    <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">
                      {!rep
                        ? "Pending check"
                        : rep.httpStatus > 0
                        ? `HTTP ${rep.httpStatus} · ${rep.httpLatencyMs} ms`
                        : "Unreachable"}
                    </div>
                    {rep && rep.httpStatus > 0 && (
                      <div
                        className={`text-[11px] ${
                          rep.routedToMicrosite ? "text-[var(--ok)]" : "text-[var(--danger)]"
                        }`}
                      >
                        {rep.routedToMicrosite
                          ? "Routed to this hero page"
                          : "Missing microsite header"}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[var(--ink-muted)]">Status Summary</div>
                    <div className="text-[var(--ink)] mt-0.5 leading-snug">
                      {rep?.summary || "Click Check Domain to run live DNS + SSL test."}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Hero Domain Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit ${subdomain}.${rootDomain}` : "Create Hero Product Domain"}
        description="Customize the subdomain, visual story, highlights, and product-only promotions."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <Tabs
            activeId={editTab}
            onChange={setEditTab}
            tabs={[
              { id: "domain", label: "Domain & Product" },
              { id: "hero", label: "Hero & Theme" },
              { id: "sections", label: "Highlights & FAQs" },
              { id: "promo", label: "Promo & Coupon" },
            ]}
          />

          {editTab === "domain" && (
            <div className="space-y-4">
              <Select
                label="Hero Product"
                required
                value={productId}
                onChange={(e) => applyProductDefaults(e.target.value)}
              >
                <option value="">Select a product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku} · {formatMoney(p.basePricePaise)})
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Subdomain name"
                  required
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  placeholder="fmb"
                  hint={`Live link: https://${subdomain || "fmb"}.${rootDomain}`}
                  className="font-mono"
                />
                <Input
                  label="Optional Custom Domain"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="shop.myproduct.com"
                  hint="Leave blank to use the wildcard subdomain above."
                  className="font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <Switch
                  checked={active}
                  onChange={setActive}
                  label="Domain is live and active"
                />
                <Switch
                  checked={showMainStoreLink}
                  onChange={setShowMainStoreLink}
                  label="Show link back to main store"
                />
              </div>
            </div>
          )}

          {editTab === "hero" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Short page title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Shown in top bar"
                />
                <Input
                  label="Cursive accent eyebrow"
                  value={eyebrow}
                  onChange={(e) => setEyebrow(e.target.value)}
                  placeholder="Limited Edition"
                />
              </div>
              <Input
                label="Hero headline"
                value={heroHeadline}
                onChange={(e) => setHeroHeadline(e.target.value)}
                placeholder="Main title visitors see first"
              />
              <Textarea
                label="Hero subheadline"
                rows={2}
                value={heroSubheadline}
                onChange={(e) => setHeroSubheadline(e.target.value)}
              />
              <MediaUploader
                value={heroImageUrl}
                onChange={setHeroImageUrl}
                label="Custom Hero Image (optional, defaults to product image)"
              />
              <div className="grid grid-cols-3 gap-4">
                <Input
                  label="Accent color"
                  type="color"
                  value={themeAccent}
                  onChange={(e) => setThemeAccent(e.target.value)}
                  className="h-11 p-1 cursor-pointer"
                />
                <Input
                  label="Page background"
                  type="color"
                  value={themeBg}
                  onChange={(e) => setThemeBg(e.target.value)}
                  className="h-11 p-1 cursor-pointer"
                />
                <Input
                  label="Hero dark surface"
                  type="color"
                  value={themeSurfaceDark}
                  onChange={(e) => setThemeSurfaceDark(e.target.value)}
                  className="h-11 p-1 cursor-pointer"
                />
              </div>
              <Input
                label="Story heading"
                value={storyHeading}
                onChange={(e) => setStoryHeading(e.target.value)}
              />
              <Textarea
                label="Product story copy"
                rows={3}
                value={storyBody}
                onChange={(e) => setStoryBody(e.target.value)}
                placeholder="Explain what makes this hero product special in plain language."
              />
            </div>
          )}

          {editTab === "sections" && (
            <div className="space-y-6">
              {/* Highlights */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Feature Highlights ({highlights.length})
                  </h3>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setHighlights((prev) => [
                        ...prev,
                        { title: "", metric: "", description: "" },
                      ])
                    }
                  >
                    Add highlight
                  </Button>
                </div>
                {highlights.map((hl, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] grid grid-cols-1 sm:grid-cols-12 gap-3"
                  >
                    <div className="sm:col-span-5">
                      <Input
                        label="Title"
                        value={hl.title}
                        onChange={(e) =>
                          setHighlights((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        label="Badge / Metric"
                        value={hl.metric}
                        onChange={(e) =>
                          setHighlights((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, metric: e.target.value } : x))
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-end justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setHighlights((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                    <div className="sm:col-span-12">
                      <Input
                        label="Description"
                        value={hl.description}
                        onChange={(e) =>
                          setHighlights((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, description: e.target.value } : x
                            )
                          )
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Reviews */}
              <div className="space-y-3 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                      Customer Reviews ({testimonials.length})
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Only add real customer feedback you have permission to share. Leave empty to hide this section.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setTestimonials((prev) => [
                        ...prev,
                        { author: "", role: "", quote: "", rating: 5 },
                      ])
                    }
                  >
                    Add review
                  </Button>
                </div>
                {testimonials.map((tm, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label="Buyer name"
                        value={tm.author}
                        onChange={(e) =>
                          setTestimonials((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, author: e.target.value } : x))
                          )
                        }
                      />
                      <Input
                        label="City or label"
                        value={tm.role}
                        onChange={(e) =>
                          setTestimonials((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x))
                          )
                        }
                      />
                      <div className="flex items-end justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setTestimonials((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      label="Quote"
                      rows={2}
                      value={tm.quote}
                      onChange={(e) =>
                        setTestimonials((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quote: e.target.value } : x))
                        )
                      }
                    />
                  </div>
                ))}
              </div>

              {/* FAQs */}
              <div className="space-y-3 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Product FAQs ({faqs.length})
                  </h3>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setFaqs((prev) => [...prev, { question: "", answer: "" }])
                    }
                  >
                    Add FAQ
                  </Button>
                </div>
                {faqs.map((fq, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] space-y-2.5"
                  >
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          label="Question"
                          value={fq.question}
                          onChange={(e) =>
                            setFaqs((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, question: e.target.value } : x))
                            )
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </Button>
                    </div>
                    <Textarea
                      label="Answer"
                      rows={2}
                      value={fq.answer}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, answer: e.target.value } : x))
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {editTab === "promo" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Promo banner message"
                  value={promoBannerText}
                  onChange={(e) => setPromoBannerText(e.target.value)}
                  placeholder="Launch offer: 15% off today with free gift box"
                />
                <Input
                  label="Promo badge"
                  value={promoBadge}
                  onChange={(e) => setPromoBadge(e.target.value)}
                  placeholder="Limited Deal"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Linked Coupon Code"
                  value={promoCouponCode}
                  onChange={(e) => setPromoCouponCode(e.target.value)}
                >
                  <option value="">No coupon linked</option>
                  {coupons.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code} · {c.title}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Offer countdown end time (optional)"
                  type="datetime-local"
                  value={promoEndsAt}
                  onChange={(e) => setPromoEndsAt(e.target.value)}
                />
              </div>

              {/* Quick Create Dedicated Coupon for This Product */}
              <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/30 bg-[var(--accent-soft)]/30 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                  <IconTag size={15} className="text-[var(--accent)]" />
                  <span>Quick Create Separate Coupon for This Product Only</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <Input
                    label="Code"
                    value={quickCode}
                    onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                    placeholder="FMB15"
                    className="font-mono uppercase"
                  />
                  <Input
                    label="Title"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="15% Off Hero Item"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      label="Type"
                      value={quickType}
                      onChange={(e) => setQuickType(e.target.value as "percent" | "fixed")}
                    >
                      <option value="percent">% Off</option>
                      <option value="fixed">₹ Off</option>
                    </Select>
                    <Input
                      label="Value"
                      type="number"
                      value={quickValue}
                      onChange={(e) => setQuickValue(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="accent"
                    loading={creatingCoupon}
                    onClick={() => void createDedicatedCoupon()}
                  >
                    Create &amp; Link
                  </Button>
                </div>
              </div>

              <Input
                label="Custom WhatsApp prefill note"
                value={whatsappPrefill}
                onChange={(e) => setWhatsappPrefill(e.target.value)}
                placeholder="Ordering from the FMB page with launch offer"
              />

              <div className="pt-3 border-t border-[var(--border)] space-y-3">
                <Input
                  label="SEO Title (optional)"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                />
                <Textarea
                  label="SEO Description (optional)"
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border)] flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="accent" loading={saving}>
              {editingId ? "Save Changes" : "Create Hero Domain"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* SSL Setup Guide Modal */}
      <Modal
        open={Boolean(sslModal?.open)}
        onClose={() => setSslModal(null)}
        title={`SSL Setup: ${sslModal?.host || ""}`}
        maxWidthClass="max-w-2xl"
      >
        {sslModal && (
          <div className="space-y-4 text-sm">
            <p className="text-[var(--ink)]">{sslModal.message}</p>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                Recommended: Wildcard Auto-SSL (covers *.{rootDomain} forever)
              </div>
              <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-dark)] text-white font-mono text-xs flex items-center justify-between gap-2">
                <span className="truncate">{sslModal.wildcardCmd}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(sslModal.wildcardCmd);
                    sileo.success({ title: "Copied command" });
                  }}
                  className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer shrink-0"
                >
                  Copy
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                Alternative: Single-subdomain SSL (no Cloudflare API needed)
              </div>
              <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-dark)] text-white font-mono text-xs flex items-center justify-between gap-2">
                <span className="truncate">{sslModal.singleCmd}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(sslModal.singleCmd);
                    sileo.success({ title: "Copied command" });
                  }}
                  className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer shrink-0"
                >
                  Copy
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
