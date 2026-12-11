import { cache } from "react";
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
    addressLine: "",
    city: "Secunderabad",
    state: "Telangana",
    pincode: "500015",
    country: "India",
    studioLat: 17.4399,
    studioLng: 78.4983,
    hoursWeekday: "Mon to Sat: 9:30 AM to 7:00 PM",
    hoursWeekend: "Sunday: Messages & Pickup by Appointment",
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
    accent: "#C44300",
    accentHover: "#A63800",
  },
  homepage: {
    announcementBar: "Custom 3D prints made to order in {city} · Shipped across India",
    heroTitle: "Custom 3D prints made with your name",
    heroSubtitle:
      "Multi-color nameplates, custom gifts, and desk items printed to order in {city}.",
    heroPrimaryCta: "Shop all items",
    heroSecondaryCta: "Request a custom print",
    heroDefaultText: "Your Name",
    featuredHeading: "Popular prints",
    featuredSubheading:
      "Pick an item, choose your colors, and add your own name or artwork.",
    filamentHeading: "Colors you can pick",
    filamentSubheading:
      "PLA+, PETG, Silk, and Wood-Fill filaments printed to order.",
    processHeading: "How your order is made",
    processSteps: [
      {
        title: "Pick colors & text",
        description:
          "Type your name, pick a size and colors, or upload a reference image on the product page.",
      },
      {
        title: "Design & file check",
        description:
          "Your text, sizing, and color layout are checked before printing starts.",
      },
      {
        title: "Printed & checked by hand",
        description:
          "Printed to order in multi-color, checked by hand, and packed safely for delivery.",
      },
      {
        title: "PIN code & map delivery",
        description:
          "Enter your PIN code and drop a map pin at checkout so delivery reaches your door.",
      },
    ],
    customCtaHeading: "Need a custom design, logo, or small batch?",
    customCtaBody:
      "Send your 3D file or a simple sketch for material options and an honest quote.",
    faqs: [
      {
        question: "How long does a custom 3D printed order take to ship?",
        answer:
          "Most single custom items take 2 to 4 working days to print before dispatch. Multi-item or custom-designed orders may take a little longer.",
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
        question: "Can I order a small batch or custom gift set?",
        answer:
          "Yes, small batches and custom gift sets are welcome. Share your quantity and timeline on WhatsApp or via the custom request form to check lead time.",
      },
    ],
  },
  seo: {
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://ams4printing.com",
    metaTitle: "AMS 3D Printing | Custom Personalized 3D Printed Items",
    metaDescription:
      "Order custom 3D printed nameplates, gifts, cultural pieces, and desk stands with your text, colors, and size.",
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
      "Custom calligraphy frames, sacred symbols, festive lanterns, family nameplates, and gifts for Islamic, Christian, Sikh, Hindu, Buddhist, Jain, and regional traditions.",
    heroImageUrl: "/showcase/cultural-plaque.jpg",
    heroStripLeft:
      "Smooth 0.12 mm finish · Matte white, walnut & silk gold",
    heroStripRight:
      "Custom scripts, family names & gift orders on WhatsApp",
    whatsappPrompt:
      "custom cultural or faith items, calligraphy frames, family nameplates, or personalized gifts",
    homeHeading: "Cultural, faith & heritage 3D prints",
    homeBody:
      "Custom calligraphy plaques, festive lanterns, faith keepsakes, and family nameplates for all traditions, printed with crisp detail in matte white, walnut, and silk gold.",
    homeCtaLabel: "Browse Cultural Collection",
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
    studioOriginPincode: "500015",
    defaultCountry: "India",
    allowCod: true,
    upiId: "",
    upiDisplayName: "AMS 3D Printing",
  },
};

const SETTINGS_CACHE_KEY = "site_config:v2";

function resolveDynamicCopy(text: string, city: string): string {
  if (!text) return text;
  const trimmedCity = (city || "").trim();
  const targetCity = trimmedCity || "India";
  let out = text
    .replace(/\{\{city\}\}/gi, targetCity)
    .replace(/\{city\}/gi, targetCity);

  if (
    trimmedCity &&
    !/^(bengaluru|bangalore)$/i.test(trimmedCity)
  ) {
    out = out.replace(/\bin\s+(Bengaluru|Bangalore)\b/gi, `in ${trimmedCity}`);
  }

  out = out
    .replace(/precision studio gear extruded to order/gi, "desk items printed to order")
    .replace(/\bstudio stands\b/gi, "desk stands")
    .replace(/extruded to order/gi, "printed to order")
    .replace(/dispatched across India in 3[–-]5 working days/gi, "shipped across India in 2 to 4 working days")
    .replace(/across all traditions\s*[—–]\s*printed/gi, "for all traditions, printed");

  return out;
}

function mergeConfig(stored: Partial<SiteConfig>): SiteConfig {
  const rawContact = {
    ...DEFAULT_SITE_CONFIG.contact,
    ...(stored.contact || {}),
    instagramHandles:
      stored.contact?.instagramHandles?.length
        ? stored.contact.instagramHandles
        : DEFAULT_SITE_CONFIG.contact.instagramHandles,
  };
  if (/^studio 14,\s*makers industrial estate$/i.test((rawContact.addressLine || "").trim())) {
    rawContact.addressLine = "";
  }
  if (/^sunday:\s*custom print queue only$/i.test((rawContact.hoursWeekend || "").trim())) {
    rawContact.hoursWeekend = "Sunday: Messages & Pickup by Appointment";
  }
  const contact = rawContact;
  const city = contact.city || DEFAULT_SITE_CONFIG.contact.city;

  const rawProcessSteps = stored.homepage?.processSteps?.length
    ? stored.homepage.processSteps
    : DEFAULT_SITE_CONFIG.homepage.processSteps;
  const processSteps = rawProcessSteps.map((step) => {
    if (step.title === "File check & slicing") {
      return {
        title: "Design & file check",
        description:
          "Your text, sizing, and color layout are checked before printing starts.",
      };
    }
    if (
      step.title === "Print & inspection" ||
      /calibrated multi-color machines|protective foam/i.test(step.description)
    ) {
      return {
        title: "Printed & checked by hand",
        description:
          "Printed to order in multi-color, checked by hand, and packed safely for delivery.",
      };
    }
    return step;
  });

  const homepageRaw = {
    ...DEFAULT_SITE_CONFIG.homepage,
    ...(stored.homepage || {}),
    processSteps,
    faqs: stored.homepage?.faqs?.length
      ? stored.homepage.faqs
      : DEFAULT_SITE_CONFIG.homepage.faqs,
  };
  if (
    homepageRaw.processHeading === "How an order gets printed" ||
    homepageRaw.processHeading === "How we make your order"
  ) {
    homepageRaw.processHeading = "How your order is made";
  }
  if (
    homepageRaw.filamentSubheading ===
    "All spools stay in dry storage for clean walls and consistent color."
  ) {
    homepageRaw.filamentSubheading =
      "PLA+, PETG, Silk, and Wood-Fill filaments printed to order.";
  }
  if (homepageRaw.customCtaHeading === "Need a custom part, logo, or bulk batch?") {
    homepageRaw.customCtaHeading = "Need a custom design, logo, or small batch?";
  }
  if (
    homepageRaw.customCtaBody ===
    "Send your STL file or sketch for material advice and an itemized quote."
  ) {
    homepageRaw.customCtaBody =
      "Send your 3D file or a simple sketch for material options and an honest quote.";
  }
  if (homepageRaw.heroDefaultText === "Aarav Studio") {
    homepageRaw.heroDefaultText = "Your Name";
  }

  const culturalRaw = {
    ...DEFAULT_SITE_CONFIG.cultural,
    ...(stored.cultural || {}),
    traditions: stored.cultural?.traditions?.length
      ? stored.cultural.traditions
      : DEFAULT_SITE_CONFIG.cultural.traditions,
  };

  const seoRaw = {
    ...DEFAULT_SITE_CONFIG.seo,
    ...(stored.seo || {}),
  };

  const mergedTheme = { ...DEFAULT_SITE_CONFIG.theme, ...(stored.theme || {}) };
  if (/^#ea5b0c$/i.test((mergedTheme.accent || "").trim())) {
    mergedTheme.accent = "#C44300";
  }
  if (/^#c94a06$/i.test((mergedTheme.accentHover || "").trim())) {
    mergedTheme.accentHover = "#A63800";
  }

  return {
    brand: { ...DEFAULT_SITE_CONFIG.brand, ...(stored.brand || {}) },
    contact,
    theme: mergedTheme,
    homepage: {
      ...homepageRaw,
      announcementBar: resolveDynamicCopy(homepageRaw.announcementBar, city),
      heroSubtitle: resolveDynamicCopy(homepageRaw.heroSubtitle, city),
    },
    seo: {
      ...seoRaw,
      metaDescription: resolveDynamicCopy(seoRaw.metaDescription, city),
    },
    cultural: {
      ...culturalRaw,
      heroSubtitle: resolveDynamicCopy(culturalRaw.heroSubtitle, city),
      homeBody: resolveDynamicCopy(culturalRaw.homeBody, city),
      whatsappPrompt: resolveDynamicCopy(culturalRaw.whatsappPrompt, city),
    },
    shipping: { ...DEFAULT_SITE_CONFIG.shipping, ...(stored.shipping || {}) },
  };
}

export const getSiteConfig = cache(async (): Promise<SiteConfig> => {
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
});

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
