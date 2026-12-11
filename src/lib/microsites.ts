import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { productMicrosites } from "@/db/schema";

export interface MicrositeHighlight {
  title: string;
  description: string;
  metric: string;
}

export interface MicrositeTestimonial {
  author: string;
  role: string;
  quote: string;
  rating: number;
}

export interface MicrositeFaq {
  question: string;
  answer: string;
}

export interface HydratedMicrosite {
  id: string;
  productId: string;
  subdomain: string;
  customDomain: string;
  title: string;
  eyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  storyHeading: string;
  storyBody: string;
  highlights: MicrositeHighlight[];
  testimonials: MicrositeTestimonial[];
  faqs: MicrositeFaq[];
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
  active: boolean;
}

function parseJsonArray<T>(raw: string | null | undefined, fallback: T[] = []): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function mapRow(row: typeof productMicrosites.$inferSelect): HydratedMicrosite {
  return {
    id: row.id,
    productId: row.productId,
    subdomain: row.subdomain,
    customDomain: row.customDomain || "",
    title: row.title || "",
    eyebrow: row.eyebrow || "",
    heroHeadline: row.heroHeadline || "",
    heroSubheadline: row.heroSubheadline || "",
    heroImageUrl: row.heroImageUrl || "",
    storyHeading: row.storyHeading || "",
    storyBody: row.storyBody || "",
    highlights: parseJsonArray<MicrositeHighlight>(row.highlightsJson),
    testimonials: parseJsonArray<MicrositeTestimonial>(row.testimonialsJson),
    faqs: parseJsonArray<MicrositeFaq>(row.faqsJson),
    themeAccent: row.themeAccent || "#EA5B0C",
    themeBg: row.themeBg || "#F6F4EF",
    themeSurfaceDark: row.themeSurfaceDark || "#141413",
    promoBannerText: row.promoBannerText || "",
    promoBadge: row.promoBadge || "",
    promoCouponCode: row.promoCouponCode || "",
    promoEndsAt: row.promoEndsAt ? new Date(row.promoEndsAt).toISOString() : null,
    whatsappPrefill: row.whatsappPrefill || "",
    showMainStoreLink: row.showMainStoreLink,
    seoTitle: row.seoTitle || "",
    seoDescription: row.seoDescription || "",
    active: row.active,
  };
}

export const getMicrositeBySubdomain = cache(
  async (
    subdomain: string,
    includeInactive = false
  ): Promise<HydratedMicrosite | null> => {
    const clean = subdomain.trim().toLowerCase();
    if (!clean) return null;
    const db = getDb();
    const row = db
      .select()
      .from(productMicrosites)
      .where(eq(productMicrosites.subdomain, clean))
      .get();
    if (!row) return null;
    if (!includeInactive && !row.active) return null;
    return mapRow(row);
  }
);

export const getActiveMicrosites = cache(
  async (): Promise<HydratedMicrosite[]> => {
    const db = getDb();
    const rows = db
      .select()
      .from(productMicrosites)
      .where(eq(productMicrosites.active, true))
      .all();
    return rows.map(mapRow);
  }
);

export function getRootDomainFromSiteUrl(siteUrl?: string): string {
  const raw = (siteUrl || "https://ams4printing.com").trim();
  try {
    const parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    if (!host || host === "localhost" || host === "127.0.0.1") {
      return "ams4printing.com";
    }
    return host;
  } catch {
    return "ams4printing.com";
  }
}

export function getMicrositePrimaryUrl(
  ms: Pick<HydratedMicrosite, "subdomain" | "customDomain">,
  rootDomain: string
): string {
  if (ms.customDomain?.trim()) {
    return `https://${ms.customDomain.trim().replace(/\/+$/, "")}`;
  }
  return `https://${ms.subdomain}.${rootDomain}`;
}
