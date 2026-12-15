import { cache } from "react";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { announcementBanners, coupons } from "@/db/schema";
import { cacheGet, cacheSet } from "@/lib/redis";

export interface PublicBanner {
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

const BANNERS_CACHE_KEY = "banners:active:v1";

const getAllBannersCached = cache(async (): Promise<PublicBanner[]> => {
  const cached = await cacheGet<PublicBanner[]>(BANNERS_CACHE_KEY);
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select()
    .from(announcementBanners)
    .orderBy(asc(announcementBanners.sortOrder), desc(announcementBanners.createdAt))
    .all();

  const list: PublicBanner[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    badge: r.badge,
    couponCode: r.couponCode,
    ctaLabel: r.ctaLabel,
    ctaUrl: r.ctaUrl,
    placement: r.placement,
    tone: r.tone,
    bgColor: r.bgColor,
    textColor: r.textColor,
    startsAt: r.startsAt instanceof Date ? r.startsAt.toISOString() : null,
    endsAt: r.endsAt instanceof Date ? r.endsAt.toISOString() : null,
    showCountdown: Boolean(r.showCountdown),
    dismissible: Boolean(r.dismissible),
    sortOrder: r.sortOrder,
    active: Boolean(r.active),
  }));
  await cacheSet(BANNERS_CACHE_KEY, list, 120);
  return list;
});

export async function getActiveBanners(
  placement?: "top_bar" | "hero_strip" | "checkout_notice"
): Promise<PublicBanner[]> {
  const list = await getAllBannersCached();
  const nowMs = Date.now();
  return list.filter((b) => {
    if (!b.active) return false;
    if (b.startsAt && new Date(b.startsAt).getTime() > nowMs) return false;
    if (b.endsAt && new Date(b.endsAt).getTime() < nowMs) return false;
    if (placement && b.placement !== placement) return false;
    return true;
  });
}

export interface PublicCouponOffer {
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
  remainingUses?: number | null;
  maxUsesPerUser: number | null;
  firstOrderOnly: boolean;
  culturalOnly: boolean;
  autoApply: boolean;
  showInCheckout?: boolean;
  active?: boolean;
}

const COUPONS_CACHE_KEY = "coupons:public:v1";

const getAllCouponsCached = cache(async (): Promise<PublicCouponOffer[]> => {
  const cached = await cacheGet<PublicCouponOffer[]>(COUPONS_CACHE_KEY);
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select()
    .from(coupons)
    .orderBy(desc(coupons.createdAt))
    .all();

  const list: PublicCouponOffer[] = rows.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    description: r.description,
    discountType: r.discountType,
    discountValue: r.discountValue,
    maxDiscountPaise: r.maxDiscountPaise,
    minOrderPaise: r.minOrderPaise,
    startsAt: r.startsAt instanceof Date ? r.startsAt.toISOString() : null,
    endsAt: r.endsAt instanceof Date ? r.endsAt.toISOString() : null,
    maxTotalUses: r.maxTotalUses,
    usedCount: r.usedCount,
    remainingUses:
      r.maxTotalUses !== null ? Math.max(0, r.maxTotalUses - r.usedCount) : null,
    maxUsesPerUser: r.maxUsesPerUser,
    firstOrderOnly: Boolean(r.firstOrderOnly),
    culturalOnly: Boolean(r.culturalOnly),
    autoApply: Boolean(r.autoApply),
    showInCheckout: Boolean(r.showInCheckout),
    active: Boolean(r.active),
  }));

  await cacheSet(COUPONS_CACHE_KEY, list, 60);
  return list;
});

export async function getPublicCheckoutCoupons(): Promise<PublicCouponOffer[]> {
  const list = await getAllCouponsCached();
  const nowMs = Date.now();
  return list.filter((c) => {
    if (c.active === false || c.showInCheckout === false) return false;
    if (c.startsAt && new Date(c.startsAt).getTime() > nowMs) return false;
    if (c.endsAt && new Date(c.endsAt).getTime() < nowMs) return false;
    if (c.maxTotalUses !== null && c.usedCount >= c.maxTotalUses) return false;
    return true;
  });
}
