"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackAnalyticsEvent } from "@/lib/analytics-client";

export function AnalyticsTracker() {
  const pathname = usePathname();
  const enteredAtRef = useRef<number>(0);
  const lastTrackedPathRef = useRef<string>("");

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/setup")) {
      return;
    }

    if (lastTrackedPathRef.current && lastTrackedPathRef.current !== pathname) {
      const prevDur = Date.now() - (enteredAtRef.current || Date.now());
      if (prevDur > 500 && prevDur < 1800000) {
        trackAnalyticsEvent({
          eventType: "page_exit",
          path: lastTrackedPathRef.current,
          durationMs: prevDur,
        });
      }
    }

    enteredAtRef.current = Date.now();
    lastTrackedPathRef.current = pathname;
    trackAnalyticsEvent({
      eventType: "page_view",
      path: pathname,
    });
  }, [pathname]);

  useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState !== "hidden") return;
      const curPath = lastTrackedPathRef.current;
      if (!curPath || curPath.startsWith("/admin") || curPath.startsWith("/setup")) {
        return;
      }
      const dur = Date.now() - (enteredAtRef.current || Date.now());
      if (dur > 500 && dur < 1800000) {
        trackAnalyticsEvent({
          eventType: "page_exit",
          path: curPath,
          durationMs: dur,
        });
      }
    };

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (href.includes("wa.me/") || href.includes("api.whatsapp.com/")) {
        trackAnalyticsEvent({
          eventType: "whatsapp_click",
          path: window.location.pathname || "/",
        });
      }
    };

    document.addEventListener("visibilitychange", onVisChange);
    document.addEventListener("click", onDocClick, true);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
      document.removeEventListener("click", onDocClick, true);
    };
  }, []);

  return null;
}
