import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { cacheGet, cacheSet, cacheInvalidatePrefix } from "@/lib/redis";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface ProcessStep {
  title: string;
  description: string;
}

export interface SiteConfig {
  brand: {
    businessName: string;
    tagline: string;
    developedBy: string;
    logoUrl: string;
    logoDarkUrl: string;
    faviconUrl: string;
    currencySymbol: string;
    currencyCode: string;
  };
  contact: {
    email: string;
    phone: string;
    whatsappNumber: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
    studioLat: number;
    studioLng: number;
    hoursWeekday: string;
    hoursWeekend: string;
    gstNumber: string;
    instagramUrl: string;
    instagramHandles: string[];
    youtubeUrl: string;
  };
  theme: {
    bg: string;
    surface: string;
    surfaceSubtle: string;
    surfaceDark: string;
    ink: string;
    inkMuted: string;
    border: string;
    accent: string;
    accentHover: string;
  };
  homepage: {
    announcementBar: string;
    heroTitle: string;
    heroSubtitle: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    heroDefaultText: string;
    featuredHeading: string;
    featuredSubheading: string;
    filamentHeading: string;
    filamentSubheading: string;
    processHeading: string;
    processSteps: ProcessStep[];
    customCtaHeading: string;
    customCtaBody: string;
    faqs: FaqItem[];
  };
  seo: {
    siteUrl: string;
    metaTitle: string;
    metaDescription: string;
    keywords: string;
    ogImageUrl: string;
  };
  shipping: {
    studioOriginPincode: string;
    defaultCountry: string;
    allowCod: boolean;
    upiId: string;
    upiDisplayName: string;
  };
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brand: {
    businessName: "AMS 3D Printing",
    tagline: "Ideas to reality, layer by layer",
    developedBy: "RapidShift Labs",
    logoUrl: "/brand/ams3d-logo-light.jpg",
    logoDarkUrl: "/brand/ams3d-logo-dark.jpg",
    faviconUrl: "/brand/ams3d-logo-dark.jpg",
    currencySymbol: "₹",
    currencyCode: "INR",
  },
  contact: {
    email: "hello@ams4printing.com",
    phone: "+91 00000 00000",
    whatsappNumber: "910000000000",
    addressLine: "Studio 14, Makers Industrial Estate",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560001",
    country: "India",
    studioLat: 12.9716,
    studioLng: 77.5946,
    hoursWeekday: "Mon – Sat: 9:30 AM – 7:00 PM",
    hoursWeekend: "Sunday: Custom Print Queue Only",
    gstNumber: "",
    instagramUrl: "https://instagram.com/ams3d.in",
    instagramHandles: ["ams3d.in", "ams3d.store", "ams3d.shop"],
    youtubeUrl: "",
  },
  theme: {
    bg: "#F6F4EF",
    surface: "#FFFFFF",
    surfaceSubtle: "#EDE9E0",
    surfaceDark: "#141413",
    ink: "#161513",
    inkMuted: "#5C5850",
    border: "#DCD6CA",
    accent: "#EA5B0C",
    accentHover: "#C94A06",
  },
  homepage: {
    announcementBar: "Made-to-order 3D prints dispatched across India in 2–4 working days",
    heroTitle: "Custom 3D prints shaped around your name",
    heroSubtitle:
      "Multi-color nameplates, personalized gifts, and precision studio gear extruded to order in Bengaluru.",
    heroPrimaryCta: "Explore custom catalog",
    heroSecondaryCta: "Request bespoke print",
    heroDefaultText: "Aarav Studio",
    featuredHeading: "Customizable prints ready for your specification",
    featuredSubheading:
      "Pick a base model, select filament colors, and personalize names, mounts, or artwork in real time.",
    filamentHeading: "Studio-grade filaments and surface finishes",
    filamentSubheading:
      "Every spool is stored in dry cabinets for crisp layer adhesion, clean overhangs, and accurate color tone.",
    processHeading: "How your custom piece moves from slicer to doorstep",
    processSteps: [
      {
        title: "Customize live",
        description:
          "Enter your custom text, dimensions, color palette, or upload a reference vector right on the product page.",
      },
      {
        title: "Precision slicing",
        description:
          "Our engineers verify wall thickness, layer height, and multi-color filament swaps before queuing your build plate.",
      },
      {
        title: "Calibrated print & finish",
        description:
          "Extruded on calibrated multi-material printers, hand-inspected under studio lighting, and packed in rigid foam.",
      },
      {
        title: "Pin-verified delivery",
        description:
          "Drop your exact map pin at checkout and validate your postal PIN code for accurate courier dispatch or studio pickup.",
      },
    ],
    customCtaHeading: "Have an STL file, logo sketch, or batch gift order?",
    customCtaBody:
      "Send your idea or 3D mesh to our print engineers for a tailored material recommendation and itemized quote.",
    faqs: [
      {
        question: "How long does a custom 3D printed order take to ship?",
        answer:
          "Most personalized items print and cure within 2 to 4 business days. Express orders are prioritized on our studio build plates.",
      },
      {
        question: "Can I preview colors and custom names before ordering?",
        answer:
          "Yes. Every customizable product includes a live color and text configurator, plus optional reference file uploads for logos or artwork.",
      },
      {
        question: "Why does checkout ask for a map pin alongside my PIN code?",
        answer:
          "Pinning your exact doorstep coordinates eliminates courier address ambiguity, especially in new layouts, tech parks, and apartment complexes.",
      },
      {
        question: "Do you handle corporate gifting or bulk custom runs?",
        answer:
          "Yes. Submit your quantity and design brief through our bespoke quote form for tiered batch pricing.",
      },
    ],
  },
  seo: {
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://ams4printing.com",
    metaTitle: "AMS 3D Printing | Custom Personalized 3D Printed Items",
    metaDescription:
      "Order custom 3D printed nameplates, personalized gifts, studio stands, and bespoke prototypes tailored with your own text, colors, and dimensions.",
    keywords:
      "AMS 3D Printing, custom 3D printing, personalized 3D nameplates, custom 3D gifts, 3D print service India",
    ogImageUrl: "",
  },
  shipping: {
    studioOriginPincode: "560001",
    defaultCountry: "India",
    allowCod: true,
    upiId: "",
    upiDisplayName: "AMS 3D Printing",
  },
};

const SETTINGS_CACHE_KEY = "site_config:v1";

function mergeConfig(stored: Partial<SiteConfig>): SiteConfig {
  return {
    brand: { ...DEFAULT_SITE_CONFIG.brand, ...(stored.brand || {}) },
    contact: {
      ...DEFAULT_SITE_CONFIG.contact,
      ...(stored.contact || {}),
      instagramHandles:
        stored.contact?.instagramHandles?.length
          ? stored.contact.instagramHandles
          : DEFAULT_SITE_CONFIG.contact.instagramHandles,
    },
    theme: { ...DEFAULT_SITE_CONFIG.theme, ...(stored.theme || {}) },
    homepage: {
      ...DEFAULT_SITE_CONFIG.homepage,
      ...(stored.homepage || {}),
      processSteps:
        stored.homepage?.processSteps?.length
          ? stored.homepage.processSteps
          : DEFAULT_SITE_CONFIG.homepage.processSteps,
      faqs:
        stored.homepage?.faqs?.length
          ? stored.homepage.faqs
          : DEFAULT_SITE_CONFIG.homepage.faqs,
    },
    seo: { ...DEFAULT_SITE_CONFIG.seo, ...(stored.seo || {}) },
    shipping: { ...DEFAULT_SITE_CONFIG.shipping, ...(stored.shipping || {}) },
  };
}

export async function getSiteConfig(): Promise<SiteConfig> {
  const cached = await cacheGet<SiteConfig>(SETTINGS_CACHE_KEY);
  if (cached) return cached;

  const db = getDb();
  const rows = db.select().from(siteSettings).all();
  const partial: Record<string, unknown> = {};

  for (const row of rows) {
    try {
      partial[row.key] = JSON.parse(row.valueJson);
    } catch {
      // Skip malformed row
    }
  }

  const merged = mergeConfig(partial as Partial<SiteConfig>);
  await cacheSet(SETTINGS_CACHE_KEY, merged, 300);
  return merged;
}

export async function saveSiteConfigSection<K extends keyof SiteConfig>(
  section: K,
  value: SiteConfig[K]
): Promise<void> {
  const db = getDb();
  const now = new Date();
  const valueJson = JSON.stringify(value);

  db.insert(siteSettings)
    .values({
      key: section,
      valueJson,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { valueJson, updatedAt: now },
    })
    .run();

  await cacheInvalidatePrefix("site_config");
}

export async function saveFullSiteConfig(
  partial: Partial<SiteConfig>
): Promise<SiteConfig> {
  const current = await getSiteConfig();
  const merged = mergeConfig({
    brand: { ...current.brand, ...(partial.brand || {}) },
    contact: { ...current.contact, ...(partial.contact || {}) },
    theme: { ...current.theme, ...(partial.theme || {}) },
    homepage: { ...current.homepage, ...(partial.homepage || {}) },
    seo: { ...current.seo, ...(partial.seo || {}) },
    shipping: { ...current.shipping, ...(partial.shipping || {}) },
  });

  const sections = Object.keys(merged) as (keyof SiteConfig)[];
  const db = getDb();
  const now = new Date();

  for (const section of sections) {
    const valueJson = JSON.stringify(merged[section]);
    db.insert(siteSettings)
      .values({ key: section, valueJson, updatedAt: now })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { valueJson, updatedAt: now },
      })
      .run();
  }

  await cacheInvalidatePrefix("site_config");
  return merged;
}
