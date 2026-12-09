"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

function canNestedElementScroll(target: EventTarget | null, deltaY: number): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.classList.contains("leaflet-container")) return true;

    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll" || node.classList.contains("scroll-contain")) &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      if (deltaY < 0 && node.scrollTop > 0) return true;
      if (deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Lightweight physics-smoothed wheel scroll and anchor glide for desktop pointers.
 * Respects reduced-motion, touch pointers, locked modals/drawers, Leaflet maps,
 * and nested scroll containers.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");

    if (reducedMotion.matches || coarsePointer.matches) {
      return;
    }

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;
    let lastTime = 0;

    const maxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    };

    const tick = (now: number) => {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.45) {
        currentY = targetY;
        window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
        stopLoop();
        return;
      }

      const factor = 1 - Math.exp(-10.5 * dt);
      currentY += diff * factor;
      window.scrollTo({ top: currentY, behavior: "instant" as ScrollBehavior });
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (document.body.style.overflow === "hidden") return;
      if (isEditableElement(e.target)) return;
      if (canNestedElementScroll(e.target, e.deltaY)) return;

      e.preventDefault();
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      const unitScale =
        e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? window.innerHeight * 0.85 : 1;
      const step = Math.max(-220, Math.min(220, e.deltaY * unitScale));
      targetY = Math.max(0, Math.min(maxScroll(), targetY + step));
      startLoop();
    };

    const syncToNative = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const abortAndSync = () => {
      stopLoop();
      currentY = window.scrollY;
      targetY = window.scrollY;
    };

    const onAnchorClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const anchor =
        e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.length < 2) return;
      const dest = document.getElementById(href.slice(1));
      if (!dest) return;

      e.preventDefault();
      const top =
        dest.getBoundingClientRect().top + window.scrollY - 80;
      if (rafId === null) {
        currentY = window.scrollY;
      }
      targetY = Math.max(0, Math.min(maxScroll(), top));
      startLoop();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", syncToNative, { passive: true });
    window.addEventListener("resize", abortAndSync, { passive: true });
    window.addEventListener("pointerdown", abortAndSync, { passive: true });
    window.addEventListener("keydown", abortAndSync, { passive: true });
    document.addEventListener("click", onAnchorClick);

    return () => {
      stopLoop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", syncToNative);
      window.removeEventListener("resize", abortAndSync);
      window.removeEventListener("pointerdown", abortAndSync);
      window.removeEventListener("keydown", abortAndSync);
      document.removeEventListener("click", onAnchorClick);
    };
  }, [pathname]);

  return null;
}
