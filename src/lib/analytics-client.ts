"use client";

export interface AnalyticsTrackPayload {
  eventType:
    | "page_view"
    | "page_exit"
    | "product_view"
    | "add_to_cart"
    | "checkout_start"
    | "coupon_apply"
    | "whatsapp_click";
  path?: string;
  productId?: string;
  micrositeId?: string;
  revenuePaise?: number;
  durationMs?: number;
}

const SESSION_KEY = "ams3d_sid_v1";
const UTM_KEY = "ams3d_utm_v1";
const MICROSITE_ATTR_KEY = "ams3d_microsite_attr_v1";

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let sid = window.sessionStorage.getItem(SESSION_KEY) || "";
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
          : Math.random().toString(36).slice(2, 14);
      window.sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return "";
  }
}

function getUtms(): { utmSource: string; utmMedium: string; utmCampaign: string } {
  if (typeof window === "undefined") {
    return { utmSource: "", utmMedium: "", utmCampaign: "" };
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    const s = sp.get("utm_source") || "";
    const m = sp.get("utm_medium") || "";
    const c = sp.get("utm_campaign") || "";
    if (s || m || c) {
      const val = { utmSource: s, utmMedium: m, utmCampaign: c };
      window.sessionStorage.setItem(UTM_KEY, JSON.stringify(val));
      return val;
    }
    const raw = window.sessionStorage.getItem(UTM_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return { utmSource: "", utmMedium: "", utmCampaign: "" };
}

export function setActiveMicrositeContext(micrositeId: string, couponCode?: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      MICROSITE_ATTR_KEY,
      JSON.stringify({
        micrositeId,
        couponCode: couponCode || "",
        host: window.location.hostname,
      })
    );
  } catch {
    // ignore
  }
}

export function getActiveMicrositeContext(): {
  micrositeId: string;
  couponCode: string;
  host: string;
} {
  if (typeof window === "undefined") {
    return { micrositeId: "", couponCode: "", host: "" };
  }
  try {
    const raw = window.sessionStorage.getItem(MICROSITE_ATTR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        micrositeId: parsed.micrositeId || "",
        couponCode: parsed.couponCode || "",
        host: parsed.host || "",
      };
    }
  } catch {
    // ignore
  }
  return { micrositeId: "", couponCode: "", host: "" };
}

export function trackAnalyticsEvent(payload: AnalyticsTrackPayload) {
  if (typeof window === "undefined") return;
  const path = payload.path || window.location.pathname || "/";
  if (path.startsWith("/admin") || path.startsWith("/setup")) return;

  const utms = getUtms();
  const attr = getActiveMicrositeContext();
  const body = JSON.stringify({
    eventType: payload.eventType,
    host: window.location.hostname || "",
    micrositeId: payload.micrositeId || attr.micrositeId || "",
    path,
    productId: payload.productId || "",
    revenuePaise: payload.revenuePaise || 0,
    durationMs: payload.durationMs || 0,
    sessionId: getSessionId(),
    referrer: document.referrer || "",
    utmSource: utms.utmSource,
    utmMedium: utms.utmMedium,
    utmCampaign: utms.utmCampaign,
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics/collect", blob)) {
        return;
      }
    }
  } catch {
    // fallback to fetch
  }

  fetch("/api/analytics/collect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}
