import { asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  analyticsEvents,
  announcementBanners,
  categories,
  coupons,
  customInquiries,
  filamentColors,
  mediaAssets,
  orderItems,
  orders,
  productImages,
  productMicrosites,
  products,
  serviceablePincodes,
  shippingMethods,
  users,
} from "@/db/schema";
import { getMaskedMapsStatus } from "@/lib/maps";
import { getRedisHealth, type RedisHealth } from "@/lib/redis";
import { getSiteConfig, type SiteConfig } from "@/lib/settings";
import { getMaskedR2Status } from "@/lib/storage";

export interface AdminOrderRow {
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

export interface AdminOrderDetail {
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
  micrositeId?: string;
  sourceHost?: string;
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

export interface AdminOrderItemRow {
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

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface AdminFilamentRow {
  id: string;
  name: string;
  hex: string;
  materialType: string;
  finish: "matte" | "silk" | "glossy" | "metallic";
  surchargePaise: number;
  inStock: boolean;
  sortOrder: number;
}

export interface AdminInquiryRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  projectTitle: string;
  description: string;
  preferredMaterial: string;
  preferredColor: string;
  quantity: number;
  referenceFileUrl: string;
  pincode: string;
  status: "new" | "quoted" | "accepted" | "archived";
}

export interface AdminAssetRow {
  id: string;
  key: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  provider: "r2" | "local";
}

export interface AdminShippingMethodRow {
  id: string;
  name: string;
  code: string;
  description: string;
  ratePaise: number;
  freeAbovePaise: number | null;
  minDays: number;
  maxDays: number;
  isPickup: boolean;
  active: boolean;
}

export interface AdminPincodeRuleRow {
  id: string;
  pattern: string;
  city: string;
  state: string;
  zone: string;
  extraFeePaise: number;
  etaDaysOverride: number | null;
  codAvailable: boolean;
  active: boolean;
}

export interface AdminBannerRow {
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

export interface AdminCouponRow {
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

export interface AdminR2Status {
  configured: boolean;
  provider: "r2" | "local";
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AdminDomainStatusReport {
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

export interface AdminMicrositeRow {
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
  highlights: Array<{ title: string; description: string; metric: string }>;
  testimonials: Array<{ author: string; role: string; quote: string; rating: number }>;
  faqs: Array<{ question: string; answer: string }>;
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
  lastDomainCheck: AdminDomainStatusReport | null;
  lastDomainCheckedAt: string | null;
  active: boolean;
}

export interface AdminMicrositeProductOption {
  id: string;
  name: string;
  slug: string;
  sku: string;
  basePricePaise: number;
  shortDescription?: string;
  images?: Array<{ url: string }>;
}

export interface AdminCouponSummary {
  id: string;
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  active: boolean;
}

export interface AdminMicrositeMiniStats {
  views: number;
  orders: number;
  revenuePaise: number;
}

export interface AdminMicrositeOption {
  id: string;
  title: string;
  subdomain: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function deriveRootDomain(siteUrl: string): string {
  const trimmed = (siteUrl || "").trim();
  if (!trimmed) return "ams4printing.com";
  try {
    const u = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "127.0.0.1" || host === "localhost") {
      return "ams4printing.com";
    }
    return host;
  } catch {
    return "ams4printing.com";
  }
}

export async function getAdminOrdersList(): Promise<AdminOrderRow[]> {
  const db = getDb();
  const countRows = db
    .select({
      orderId: orderItems.orderId,
      itemCount: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
    })
    .from(orderItems)
    .groupBy(orderItems.orderId)
    .all();

  const itemTotals = new Map<string, number>();
  for (const r of countRows) {
    itemTotals.set(r.orderId, Number(r.itemCount) || 0);
  }

  const rows = db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .all();

  return rows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    city: o.city,
    pincode: o.pincode,
    lat: o.lat ?? null,
    lng: o.lng ?? null,
    shippingMethodName: o.shippingMethodName,
    sourceHost: o.sourceHost || "",
    micrositeId: o.micrositeId || "",
    totalPaise: o.totalPaise,
    status: o.status,
    paymentStatus: o.paymentStatus,
    itemCount: itemTotals.get(o.id) || 0,
    createdAt: o.createdAt ? o.createdAt.toISOString() : new Date().toISOString(),
  }));
}

export async function getAdminOrderDetail(
  id: string
): Promise<{ order: AdminOrderDetail; items: AdminOrderItemRow[] } | null> {
  const db = getDb();
  const o = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!o) return null;

  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, id))
    .all();

  return {
    order: {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      customerPhone: o.customerPhone,
      addressLine1: o.addressLine1,
      addressLine2: o.addressLine2,
      landmark: o.landmark,
      city: o.city,
      state: o.state,
      pincode: o.pincode,
      country: o.country,
      lat: o.lat ?? null,
      lng: o.lng ?? null,
      formattedMapAddress: o.formattedMapAddress,
      shippingMethodName: o.shippingMethodName,
      shippingCostPaise: o.shippingCostPaise,
      couponCode: o.couponCode || "",
      discountPaise: o.discountPaise || 0,
      micrositeId: o.micrositeId || "",
      sourceHost: o.sourceHost || "",
      subtotalPaise: o.subtotalPaise,
      totalPaise: o.totalPaise,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      trackingNumber: o.trackingNumber,
      trackingUrl: o.trackingUrl,
      customerNotes: o.customerNotes,
      adminNotes: o.adminNotes,
    },
    items: items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      colorName: item.colorName,
      colorHex: item.colorHex,
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise: item.lineTotalPaise,
      customizationsJson: item.customizationsJson,
    })),
  };
}

export async function getAdminCategoriesList(): Promise<AdminCategoryRow[]> {
  const db = getDb();
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      imageUrl: categories.imageUrl,
      sortOrder: categories.sortOrder,
      active: categories.active,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
}

export async function getAdminColorsList(): Promise<AdminFilamentRow[]> {
  const db = getDb();
  return db
    .select({
      id: filamentColors.id,
      name: filamentColors.name,
      hex: filamentColors.hex,
      materialType: filamentColors.materialType,
      finish: filamentColors.finish,
      surchargePaise: filamentColors.surchargePaise,
      inStock: filamentColors.inStock,
      sortOrder: filamentColors.sortOrder,
    })
    .from(filamentColors)
    .orderBy(asc(filamentColors.sortOrder), asc(filamentColors.name))
    .all();
}

export async function getAdminInquiriesList(): Promise<AdminInquiryRow[]> {
  const db = getDb();
  return db
    .select({
      id: customInquiries.id,
      name: customInquiries.name,
      email: customInquiries.email,
      phone: customInquiries.phone,
      projectTitle: customInquiries.projectTitle,
      description: customInquiries.description,
      preferredMaterial: customInquiries.preferredMaterial,
      preferredColor: customInquiries.preferredColor,
      quantity: customInquiries.quantity,
      referenceFileUrl: customInquiries.referenceFileUrl,
      pincode: customInquiries.pincode,
      status: customInquiries.status,
    })
    .from(customInquiries)
    .orderBy(desc(customInquiries.createdAt))
    .all();
}

export async function getAdminMediaList(): Promise<AdminAssetRow[]> {
  const db = getDb();
  return db
    .select({
      id: mediaAssets.id,
      key: mediaAssets.key,
      url: mediaAssets.url,
      filename: mediaAssets.filename,
      mimeType: mediaAssets.mimeType,
      sizeBytes: mediaAssets.sizeBytes,
      provider: mediaAssets.provider,
    })
    .from(mediaAssets)
    .orderBy(desc(mediaAssets.createdAt))
    .all();
}

export async function getAdminShippingData(): Promise<{
  methods: AdminShippingMethodRow[];
  pincodes: AdminPincodeRuleRow[];
}> {
  const db = getDb();
  const methods = db
    .select({
      id: shippingMethods.id,
      name: shippingMethods.name,
      code: shippingMethods.code,
      description: shippingMethods.description,
      ratePaise: shippingMethods.ratePaise,
      freeAbovePaise: shippingMethods.freeAbovePaise,
      minDays: shippingMethods.minDays,
      maxDays: shippingMethods.maxDays,
      isPickup: shippingMethods.isPickup,
      active: shippingMethods.active,
    })
    .from(shippingMethods)
    .orderBy(asc(shippingMethods.sortOrder), asc(shippingMethods.name))
    .all();

  const pincodes = db
    .select({
      id: serviceablePincodes.id,
      pattern: serviceablePincodes.pattern,
      city: serviceablePincodes.city,
      state: serviceablePincodes.state,
      zone: serviceablePincodes.zone,
      extraFeePaise: serviceablePincodes.extraFeePaise,
      etaDaysOverride: serviceablePincodes.etaDaysOverride,
      codAvailable: serviceablePincodes.codAvailable,
      active: serviceablePincodes.active,
    })
    .from(serviceablePincodes)
    .orderBy(asc(serviceablePincodes.pattern))
    .all();

  return { methods, pincodes };
}

export async function getAdminPromotionsData(): Promise<{
  banners: AdminBannerRow[];
  coupons: AdminCouponRow[];
  categories: Array<{ id: string; name: string }>;
  products: Array<{ id: string; name: string }>;
}> {
  const db = getDb();
  const bannerRows = db
    .select()
    .from(announcementBanners)
    .orderBy(asc(announcementBanners.sortOrder), desc(announcementBanners.createdAt))
    .all();

  const couponRows = db
    .select()
    .from(coupons)
    .orderBy(desc(coupons.createdAt))
    .all();

  const catRows = db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();

  const prodRows = db
    .select({ id: products.id, name: products.name })
    .from(products)
    .orderBy(asc(products.name))
    .all();

  return {
    banners: bannerRows.map((b) => ({
      id: b.id,
      title: b.title,
      badge: b.badge,
      couponCode: b.couponCode,
      ctaLabel: b.ctaLabel,
      ctaUrl: b.ctaUrl,
      placement: b.placement,
      tone: b.tone,
      bgColor: b.bgColor,
      textColor: b.textColor,
      startsAt: b.startsAt ? b.startsAt.toISOString() : null,
      endsAt: b.endsAt ? b.endsAt.toISOString() : null,
      showCountdown: b.showCountdown,
      dismissible: b.dismissible,
      sortOrder: b.sortOrder,
      active: b.active,
    })),
    coupons: couponRows.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscountPaise: c.maxDiscountPaise ?? null,
      minOrderPaise: c.minOrderPaise,
      startsAt: c.startsAt ? c.startsAt.toISOString() : null,
      endsAt: c.endsAt ? c.endsAt.toISOString() : null,
      maxTotalUses: c.maxTotalUses ?? null,
      usedCount: c.usedCount,
      maxUsesPerUser: c.maxUsesPerUser ?? null,
      firstOrderOnly: c.firstOrderOnly,
      culturalOnly: c.culturalOnly,
      applicableCategoryIds: safeJsonParse<string[]>(
        c.applicableCategoryIdsJson,
        []
      ),
      applicableProductIds: safeJsonParse<string[]>(
        c.applicableProductIdsJson,
        []
      ),
      autoApply: c.autoApply,
      showInCheckout: c.showInCheckout,
      active: c.active,
    })),
    categories: catRows,
    products: prodRows,
  };
}

export async function getAdminSettingsData(): Promise<{
  config: SiteConfig;
  r2: AdminR2Status;
  redis: RedisHealth;
  maps: { configured: boolean; maskedKey: string };
  users: AdminUserRow[];
}> {
  const db = getDb();
  const [config, r2, redis, maps] = await Promise.all([
    getSiteConfig(),
    getMaskedR2Status(),
    getRedisHealth(),
    getMaskedMapsStatus(),
  ]);

  const userRows = db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .orderBy(asc(users.createdAt))
    .all();

  return { config, r2, redis, maps, users: userRows };
}

export async function getAdminMicrositesData(): Promise<{
  microsites: AdminMicrositeRow[];
  products: AdminMicrositeProductOption[];
  coupons: AdminCouponSummary[];
  rootDomain: string;
  serverIp: string;
  stats7d: Record<string, AdminMicrositeMiniStats>;
}> {
  const db = getDb();
  const config = await getSiteConfig();
  const rootDomain = deriveRootDomain(config.seo.siteUrl);

  const msRows = db
    .select()
    .from(productMicrosites)
    .orderBy(desc(productMicrosites.createdAt))
    .all();

  const prodRows = db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      sku: products.sku,
      basePricePaise: products.basePricePaise,
      shortDescription: products.shortDescription,
    })
    .from(products)
    .orderBy(asc(products.name))
    .all();

  const imgRows = db
    .select({
      productId: productImages.productId,
      url: productImages.url,
    })
    .from(productImages)
    .orderBy(asc(productImages.sortOrder))
    .all();

  const firstImageMap = new Map<string, string>();
  for (const img of imgRows) {
    if (!firstImageMap.has(img.productId)) {
      firstImageMap.set(img.productId, img.url);
    }
  }

  const productMap = new Map(prodRows.map((p) => [p.id, p]));

  const couponRows = db
    .select({
      id: coupons.id,
      code: coupons.code,
      title: coupons.title,
      discountType: coupons.discountType,
      discountValue: coupons.discountValue,
      active: coupons.active,
    })
    .from(coupons)
    .orderBy(desc(coupons.createdAt))
    .all();

  const statRows = db
    .select({
      micrositeId: analyticsEvents.micrositeId,
      views: sql<number>`coalesce(sum(case when ${analyticsEvents.eventType} = 'page_view' then 1 else 0 end), 0)`,
      orders: sql<number>`coalesce(sum(case when ${analyticsEvents.eventType} = 'purchase' then 1 else 0 end), 0)`,
      revenuePaise: sql<number>`coalesce(sum(case when ${analyticsEvents.eventType} = 'purchase' then ${analyticsEvents.revenuePaise} else 0 end), 0)`,
    })
    .from(analyticsEvents)
    .where(
      sql`${analyticsEvents.micrositeId} != '' AND ${analyticsEvents.createdAt} >= (unixepoch() - 604800)`
    )
    .groupBy(analyticsEvents.micrositeId)
    .all();

  const stats7d: Record<string, AdminMicrositeMiniStats> = {};
  for (const r of statRows) {
    stats7d[r.micrositeId] = {
      views: Number(r.views) || 0,
      orders: Number(r.orders) || 0,
      revenuePaise: Number(r.revenuePaise) || 0,
    };
  }

  return {
    microsites: msRows.map((m) => {
      const p = productMap.get(m.productId);
      const parsedCheck = safeJsonParse<AdminDomainStatusReport | null>(
        m.lastDomainCheckJson,
        null
      );
      return {
        id: m.id,
        productId: m.productId,
        productName: p?.name,
        productSlug: p?.slug,
        productSku: p?.sku,
        productPricePaise: p?.basePricePaise,
        productImageUrl: firstImageMap.get(m.productId) || "",
        subdomain: m.subdomain,
        customDomain: m.customDomain,
        title: m.title,
        eyebrow: m.eyebrow,
        heroHeadline: m.heroHeadline,
        heroSubheadline: m.heroSubheadline,
        heroImageUrl: m.heroImageUrl,
        storyHeading: m.storyHeading,
        storyBody: m.storyBody,
        highlights: safeJsonParse(m.highlightsJson, []),
        testimonials: safeJsonParse(m.testimonialsJson, []),
        faqs: safeJsonParse(m.faqsJson, []),
        themeAccent: m.themeAccent,
        themeBg: m.themeBg,
        themeSurfaceDark: m.themeSurfaceDark,
        promoBannerText: m.promoBannerText,
        promoBadge: m.promoBadge,
        promoCouponCode: m.promoCouponCode,
        promoEndsAt: m.promoEndsAt ? m.promoEndsAt.toISOString() : null,
        whatsappPrefill: m.whatsappPrefill,
        showMainStoreLink: m.showMainStoreLink,
        seoTitle: m.seoTitle,
        seoDescription: m.seoDescription,
        lastDomainCheck:
          parsedCheck && parsedCheck.host ? parsedCheck : null,
        lastDomainCheckedAt: m.lastDomainCheckedAt
          ? m.lastDomainCheckedAt.toISOString()
          : null,
        active: m.active,
      };
    }),
    products: prodRows.map((p) => {
      const img = firstImageMap.get(p.id);
      return {
        ...p,
        images: img ? [{ url: img }] : [],
      };
    }),
    coupons: couponRows,
    rootDomain,
    serverIp: process.env.SERVER_PUBLIC_IP || "",
    stats7d,
  };
}

export async function getAdminMicrositeOptions(): Promise<AdminMicrositeOption[]> {
  const db = getDb();
  return db
    .select({
      id: productMicrosites.id,
      title: productMicrosites.title,
      subdomain: productMicrosites.subdomain,
    })
    .from(productMicrosites)
    .orderBy(desc(productMicrosites.createdAt))
    .all();
}
