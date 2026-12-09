"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { sileo } from "sileo";
import { IconArrowRight, IconClose, IconCopy } from "@/components/ui/Icons";
import type { PublicBanner } from "@/lib/promotions";

function toneClasses(tone: PublicBanner["tone"]) {
  switch (tone) {
    case "accent":
      return "bg-[var(--accent)] text-white";
    case "emerald":
      return "bg-[#114232] text-white";
    case "gold":
      return "bg-[#C98A1A] text-[#141413]";
    case "dark":
    default:
      return "bg-[var(--surface-dark)] text-[var(--ink-on-dark)]";
  }
}

function useCountdownText(endsAt: string | null, enabled: boolean): string {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!enabled || !endsAt) return;
    const target = new Date(endsAt).getTime();
    const tick = () => {
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      if (diff <= 0) {
        setLabel("Ends soon");
        return;
      }
      const d = Math.floor(diff / 86400);
      const h = Math.floor((diff % 86400) / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      if (d > 0) {
        setLabel(`${d}d ${h}h ${m}m left`);
      } else {
        setLabel(
          `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} left`
        );
      }
    };
    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [endsAt, enabled]);
  return enabled && endsAt ? label : "";
}

function subscribeDismissed(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("ams3d-banner-dismiss", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("ams3d-banner-dismiss", cb);
  };
}

function getDismissedSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return window.localStorage.getItem("ams3d_dismissed_banners") || "[]";
  } catch {
    return "[]";
  }
}

function BannerContent({ banner }: { banner: PublicBanner }) {
  const countdown = useCountdownText(banner.endsAt, banner.showCountdown);

  const copyCode = async () => {
    if (!banner.couponCode) return;
    try {
      await navigator.clipboard.writeText(banner.couponCode);
      sileo.success({
        title: `Copied code ${banner.couponCode}`,
        description: "Paste or apply it during checkout.",
      });
    } catch {
      sileo.info({ title: `Promo code: ${banner.couponCode}` });
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 min-w-0">
      {banner.badge && (
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 border border-white/20 shrink-0">
          {banner.badge}
        </span>
      )}
      <span className="font-medium truncate">{banner.title}</span>
      {countdown && (
        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/25 tabular-nums shrink-0">
          {countdown}
        </span>
      )}
      {banner.couponCode && (
        <button
          type="button"
          onClick={() => void copyCode()}
          title="Click to copy promo code"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded border border-dashed border-current/45 bg-white/10 hover:bg-white/20 cursor-pointer shrink-0 transition-colors"
        >
          <span>{banner.couponCode}</span>
          <IconCopy size={11} />
        </button>
      )}
      {banner.ctaLabel && banner.ctaUrl && (
        <Link
          href={banner.ctaUrl}
          className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:opacity-85 shrink-0"
        >
          <span>{banner.ctaLabel}</span>
          <IconArrowRight size={12} />
        </Link>
      )}
    </div>
  );
}

export function TopAnnouncementBar({
  banners,
  fallbackText,
  cityLabel,
}: {
  banners: PublicBanner[];
  fallbackText: string;
  cityLabel: string;
}) {
  const dismissedRaw = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    () => "[]"
  );
  let dismissedIds: string[] = [];
  try {
    dismissedIds = JSON.parse(dismissedRaw) as string[];
  } catch {
    dismissedIds = [];
  }
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const visibleBanners = banners.filter((b) => !dismissedIds.includes(b.id));

  useEffect(() => {
    if (visibleBanners.length <= 1 || paused) return;
    const t = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % visibleBanners.length);
    }, 5200);
    return () => window.clearInterval(t);
  }, [visibleBanners.length, paused]);

  const dismiss = (id: string) => {
    const next = [...dismissedIds, id];
    try {
      window.localStorage.setItem("ams3d_dismissed_banners", JSON.stringify(next));
      window.dispatchEvent(new Event("ams3d-banner-dismiss"));
    } catch {
      // ignore
    }
  };

  if (visibleBanners.length === 0) {
    if (!fallbackText) return null;
    return (
      <div className="w-full bg-[var(--surface-dark)] text-[var(--ink-on-dark)] text-xs sm:text-[13px] py-2 px-4 sm:px-6 lg:px-10">
        <div className="w-full flex items-center justify-between gap-4 truncate">
          <span className="truncate">{fallbackText}</span>
          <span className="hidden md:inline font-mono text-[11px] text-[var(--ink-on-dark-muted)] shrink-0">
            {cityLabel}
          </span>
        </div>
      </div>
    );
  }

  const current = visibleBanners[activeIdx % visibleBanners.length];
  const customStyle =
    current.tone === "custom"
      ? { backgroundColor: current.bgColor, color: current.textColor }
      : undefined;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={customStyle}
      className={`w-full text-xs sm:text-[13px] py-2 px-4 sm:px-6 lg:px-10 transition-colors duration-200 ${
        current.tone === "custom" ? "" : toneClasses(current.tone)
      }`}
    >
      <div className="w-full flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <BannerContent banner={current} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {visibleBanners.length > 1 && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono opacity-80">
              <button
                type="button"
                aria-label="Previous announcement"
                onClick={() =>
                  setActiveIdx(
                    (i) => (i - 1 + visibleBanners.length) % visibleBanners.length
                  )
                }
                className="px-1.5 py-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                &lsaquo;
              </button>
              <span className="tabular-nums">
                {(activeIdx % visibleBanners.length) + 1}/{visibleBanners.length}
              </span>
              <button
                type="button"
                aria-label="Next announcement"
                onClick={() =>
                  setActiveIdx((i) => (i + 1) % visibleBanners.length)
                }
                className="px-1.5 py-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                &rsaquo;
              </button>
            </div>
          )}

          <span className="hidden lg:inline font-mono text-[11px] opacity-75">
            {cityLabel}
          </span>

          {current.dismissible && (
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => dismiss(current.id)}
              className="p-1 rounded hover:bg-white/15 cursor-pointer opacity-80 hover:opacity-100"
            >
              <IconClose size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PromoStripBanner({ banners }: { banners: PublicBanner[] }) {
  if (!banners || banners.length === 0) return null;
  return (
    <div className="w-full flex flex-col gap-2">
      {banners.map((b) => {
        const customStyle =
          b.tone === "custom"
            ? { backgroundColor: b.bgColor, color: b.textColor }
            : undefined;
        return (
          <div
            key={b.id}
            style={customStyle}
            className={`w-full rounded-[var(--radius-md)] px-4 py-3 text-xs sm:text-sm border border-black/10 flex flex-wrap items-center justify-between gap-3 ${
              b.tone === "custom" ? "" : toneClasses(b.tone)
            }`}
          >
            <BannerContent banner={b} />
          </div>
        );
      })}
    </div>
  );
}
