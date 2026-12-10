import { getDb } from "@/db";
import { serviceablePincodes } from "@/db/schema";
import { getActiveShippingMethods } from "@/lib/catalog";
import { cacheGet, cacheSet } from "@/lib/redis";
import { eq } from "drizzle-orm";

export interface PincodeValidationResult {
  serviceable: boolean;
  pincode: string;
  city: string;
  state: string;
  zone: string;
  codAvailable: boolean;
  extraFeePaise: number;
  etaDays: number | null;
  matchedRule: string;
  message: string;
  shippingMethods: Array<{
    id: string;
    name: string;
    code: string;
    description: string;
    costPaise: number;
    minDays: number;
    maxDays: number;
    isPickup: boolean;
  }>;
}

function matchPatternScore(pattern: string, pincode: string): number {
  const clean = pattern.trim();
  if (clean === pincode) return 1000;
  if (clean === "*") return 1;
  if (clean.endsWith("*")) {
    const prefix = clean.slice(0, -1);
    if (prefix.length > 0 && pincode.startsWith(prefix)) {
      return 100 + prefix.length * 10;
    }
  }
  return -1;
}

async function lookupIndiaPostCityState(
  pincode: string
): Promise<{ city: string; state: string } | null> {
  if (!/^\d{6}$/.test(pincode)) return null;
  const cacheKey = `indiapost:${pincode}`;
  const cached = await cacheGet<{ city: string; state: string }>(cacheKey);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(
      `https://api.postalpincode.in/pincode/${pincode}`,
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{
      Status?: string;
      PostOffice?: Array<{ District?: string; State?: string }>;
    }>;
    const office = data?.[0]?.PostOffice?.[0];
    if (data?.[0]?.Status === "Success" && office) {
      const result = {
        city: office.District || "",
        state: office.State || "",
      };
      await cacheSet(cacheKey, result, 86400);
      return result;
    }
  } catch {
    // External lookup is purely enrichment; never block checkout
  }
  return null;
}

export async function validatePincode(params: {
  pincode: string;
  subtotalPaise?: number;
}): Promise<PincodeValidationResult> {
  const pincode = params.pincode.trim();
  const subtotalPaise = Math.max(0, params.subtotalPaise || 0);

  if (!/^[A-Za-z0-9\-\s]{4,10}$/.test(pincode)) {
    return {
      serviceable: false,
      pincode,
      city: "",
      state: "",
      zone: "",
      codAvailable: false,
      extraFeePaise: 0,
      etaDays: null,
      matchedRule: "",
      message: "Enter a valid 6-digit PIN code (e.g. 500015).",
      shippingMethods: [],
    };
  }

  const db = getDb();
  const rules = db
    .select()
    .from(serviceablePincodes)
    .where(eq(serviceablePincodes.active, true))
    .all();

  let bestRule: (typeof serviceablePincodes.$inferSelect) | null = null;
  let bestScore = -1;

  for (const rule of rules) {
    const score = matchPatternScore(rule.pattern, pincode);
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (!bestRule) {
    return {
      serviceable: false,
      pincode,
      city: "",
      state: "",
      zone: "",
      codAvailable: false,
      extraFeePaise: 0,
      etaDays: null,
      matchedRule: "",
      message: `Delivery is not yet active for PIN code ${pincode}. Message on WhatsApp or email for a manual courier quote.`,
      shippingMethods: [],
    };
  }

  let city = bestRule.city;
  let state = bestRule.state;
  if (!city || !state) {
    const postInfo = await lookupIndiaPostCityState(pincode);
    if (postInfo) {
      city = city || postInfo.city;
      state = state || postInfo.state;
    }
  }

  const methods = await getActiveShippingMethods();
  const calculatedMethods = methods
    .filter((m) => {
      if (m.code === "hyperlocal" && bestRule!.etaDaysOverride !== 1) {
        return false;
      }
      return true;
    })
    .map((m) => {
      let costPaise = m.ratePaise;
      if (
        m.freeAbovePaise !== null &&
        m.freeAbovePaise !== undefined &&
        subtotalPaise >= m.freeAbovePaise
      ) {
        costPaise = 0;
      }
      if (!m.isPickup && costPaise > 0) {
        costPaise += bestRule!.extraFeePaise;
      }

      const minDays =
        m.isPickup
          ? m.minDays
          : bestRule!.etaDaysOverride
          ? Math.max(1, bestRule!.etaDaysOverride)
          : m.minDays;
      const maxDays =
        m.isPickup
          ? m.maxDays
          : bestRule!.etaDaysOverride
          ? Math.max(minDays, bestRule!.etaDaysOverride + 1)
          : m.maxDays;

      return {
        id: m.id,
        name: m.name,
        code: m.code,
        description: m.description,
        costPaise,
        minDays,
        maxDays,
        isPickup: m.isPickup,
      };
    });

  const placeLabel = [city, state].filter(Boolean).join(", ");
  const etaText = bestRule.etaDaysOverride
    ? `Estimated transit ${bestRule.etaDaysOverride} to ${bestRule.etaDaysOverride + 1} days after printing.`
    : "Delivery available to this PIN code.";

  return {
    serviceable: true,
    pincode,
    city,
    state,
    zone: bestRule.zone,
    codAvailable: bestRule.codAvailable,
    extraFeePaise: bestRule.extraFeePaise,
    etaDays: bestRule.etaDaysOverride,
    matchedRule: bestRule.pattern,
    message: placeLabel
      ? `Deliverable to ${placeLabel} (${bestRule.zone}). ${etaText}`
      : `Deliverable in ${bestRule.zone}. ${etaText}`,
    shippingMethods: calculatedMethods,
  };
}
