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

export interface CulturalTradition {
  id: string;
  label: string;
  description: string;
  keywords: string[];
}

export interface CulturalConfig {
  enabled: boolean;
  navLabel: string;
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroStripLeft: string;
  heroStripRight: string;
  whatsappPrompt: string;
  homeHeading: string;
  homeBody: string;
  homeCtaLabel: string;
  traditions: CulturalTradition[];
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
  cultural: CulturalConfig;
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
    hoursWeekday: "Mon to Sat: 9:30 AM to 7:00 PM",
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
    announcementBar: "Custom 3D prints shipped across India in 2 to 4 working days",
    heroTitle: "Custom 3D prints made with your name",
    heroSubtitle:
      "Multi-color desk nameplates, gifts, and studio stands printed to order in Bengaluru.",
    heroPrimaryCta: "Explore catalog",
    heroSecondaryCta: "Request custom print",
    heroDefaultText: "Aarav Studio",
    featuredHeading: "Popular prints",
    featuredSubheading:
      "Pick a model, choose your filament colors, and add your own text or artwork.",
    filamentHeading: "Available filament colors",
    filamentSubheading:
      "All spools stay in dry storage for clean walls and consistent color.",
    processHeading: "How an order gets printed",
    processSteps: [
      {
        title: "Pick colors & text",
        description:
          "Enter your name, select dimensions, choose filament colors, or upload a logo on the product page.",
      },
      {
        title: "File check & slicing",
        description:
          "We check wall thickness, layer height, and color swaps before queuing your print.",
      },
      {
        title: "Print & inspection",
        description:
          "Each part prints on calibrated multi-color machines, gets checked by hand, and ships in protective foam.",
      },
      {
        title: "PIN & map delivery",
        description:
          "Check your PIN code and drop a doorstep map pin at checkout for local delivery or courier dispatch.",
      },
    ],
    customCtaHeading: "Need a custom part, logo, or bulk batch?",
    customCtaBody:
      "Send your STL file or sketch for material advice and an itemized quote.",
    faqs: [
      {
        question: "How long does a custom 3D printed order take to ship?",
        answer:
          "Most custom items print within 2 to 4 working days before dispatch.",
      },
      {
        question: "Can I preview colors and custom text before ordering?",
        answer:
          "Yes. Customizable listings let you choose base and accent colors, enter text, or attach reference files.",
      },
      {
        question: "Why does checkout ask for a map pin alongside my PIN code?",
        answer:
          "Dropping a map pin helps the courier find exact buildings, apartments, and tech parks without confusion.",
      },
      {
        question: "Do you handle corporate gifting or bulk orders?",
        answer:
          "Yes. Send your quantity and design notes through our custom request form or directly on WhatsApp.",
      },
    ],
  },
  seo: {
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://ams4printing.com",
    metaTitle: "AMS 3D Printing | Custom Personalized 3D Printed Items",
    metaDescription:
      "Order custom 3D printed nameplates, gifts, cultural pieces, and studio stands with your text, colors, and size.",
    keywords:
      "AMS 3D Printing, custom 3D printing, personalized 3D nameplates, custom 3D gifts, 3D print service India",
    ogImageUrl: "",
  },
  cultural: {
    enabled: true,
    navLabel: "Cultural",
    eyebrow: "All Faiths & Cultural Heritage",
    heroTitle: "Cultural & faith-inspired 3D prints",
    heroSubtitle:
      "Custom calligraphy frames, sacred symbols, festive lanterns, family entrance plaques, and keepsakes crafted across Islamic, Christian, Sikh, Hindu, Buddhist, Jain, and regional traditions.",
    heroImageUrl: "/showcase/cultural-plaque.jpg",
    heroStripLeft:
      "0.12 mm layer detail · Matte alabaster, walnut composite & silk gold",
    heroStripRight:
      "Custom scripts, family names & festive bulk orders via WhatsApp",
    whatsappPrompt:
      "custom Cultural or Faith 3D editions, calligraphy frames, family plaques, or festive bulk gifting",
    homeHeading: "Cultural, faith & heritage 3D prints",
    homeBody:
      "Custom calligraphy plaques, festive lanterns, sacred keepsakes, and family nameplates across all traditions—printed at 0.12 mm detail in alabaster, walnut composite, and silk gold.",
    homeCtaLabel: "Explore Cultural Collection",
    traditions: [
      {
        id: "islamic",
        label: "Islamic & Eid",
        description: "Arabic calligraphy plaques, crescent lanterns, and Eid gift keepsakes.",
        keywords: [
          "islamic",
          "eid",
          "ramadan",
          "allah",
          "bismillah",
          "ayatul",
          "kursi",
          "crescent",
          "mosque",
          "calligraphy",
          "arabic",
          "lantern",
          "fanous",
        ],
      },
      {
        id: "christian",
        label: "Christian & Christmas",
        description: "Minimalist crosses, nativity scenes, scriptural plaques, and ornaments.",
        keywords: [
          "christian",
          "cross",
          "crucifix",
          "christmas",
          "nativity",
          "angel",
          "bible",
          "church",
          "star",
        ],
      },
      {
        id: "sikh",
        label: "Sikh & Gurpurab",
        description: "Khanda emblems, Ik Onkar panels, and Gurmukhi home plaques.",
        keywords: [
          "sikh",
          "khanda",
          "ek onkar",
          "ik onkar",
          "gurpurab",
          "waheguru",
          "gurmukhi",
        ],
      },
      {
        id: "hindu",
        label: "Hindu & Diwali",
        description: "Mandir sculptures, shadow diya lanterns, and shikhara models.",
        keywords: [
          "hindu",
          "ganesha",
          "murti",
          "mandir",
          "diya",
          "diwali",
          "om",
          "temple",
          "lotus",
          "shikhara",
        ],
      },
      {
        id: "buddhist-jain",
        label: "Buddhist & Jain",
        description: "Calm meditation statues, stupa forms, and sacred script plaques.",
        keywords: [
          "buddha",
          "buddhist",
          "jain",
          "stupa",
          "navkar",
          "ahimsa",
          "dharma",
          "meditation",
        ],
      },
      {
        id: "heritage",
        label: "Family & Heritage",
        description: "Custom entrance nameplates, housewarming plaques, and regional motifs.",
        keywords: [
          "plaque",
          "nameplate",
          "entrance",
          "family",
          "heritage",
          "housewarming",
          "wedding",
          "gift",
        ],
      },
    ],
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
    cultural: {
      ...DEFAULT_SITE_CONFIG.cultural,
      ...(stored.cultural || {}),
      traditions:
        stored.cultural?.traditions?.length
          ? stored.cultural.traditions
          : DEFAULT_SITE_CONFIG.cultural.traditions,
    },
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
    cultural: { ...current.cultural, ...(partial.cultural || {}) },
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
