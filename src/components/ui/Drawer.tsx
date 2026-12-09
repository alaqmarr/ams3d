"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { IconClose } from "./Icons";

const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{
    active: boolean;
    startY: number;
    startTime: number;
    currentDelta: number;
  }>({ active: false, startY: 0, startTime: 0, currentDelta: 0 });

  useEffect(() => {
    const syncBreakpoint = () => setIsMobile(window.innerWidth < 768);
    syncBreakpoint();
    window.addEventListener("resize", syncBreakpoint, { passive: true });
    return () => window.removeEventListener("resize", syncBreakpoint);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 768) return;
    if (dragState.current.active) return;
    dragState.current = {
      active: true,
      startY: e.clientY,
      startTime: Date.now(),
      currentDelta: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !sheetRef.current) return;
    const rawDelta = e.clientY - dragState.current.startY;
    const clamped =
      rawDelta < 0
        ? Math.max(-28, rawDelta * 0.25)
        : rawDelta;
    dragState.current.currentDelta = clamped;
    sheetRef.current.style.transition = "none";
    sheetRef.current.style.transform = `translateY(${clamped}px)`;
    if (backdropRef.current && clamped > 0) {
      const ratio = Math.max(0.15, 1 - clamped / 420);
      backdropRef.current.style.opacity = String(ratio);
    }
  };

  const onPointerEnd = () => {
    if (!dragState.current.active || !sheetRef.current) return;
    const { currentDelta, startTime } = dragState.current;
    dragState.current.active = false;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = currentDelta / elapsed;

    if (currentDelta > 110 || velocity > 0.42) {
      onClose();
      return;
    }

    sheetRef.current.style.transition = "transform 340ms var(--ease-drawer)";
    sheetRef.current.style.transform = "translateY(0)";
    if (backdropRef.current) {
      backdropRef.current.style.opacity = "1";
    }
  };

  const sheetInitial = reduce
    ? { opacity: 0 }
    : isMobile
    ? { opacity: 0.85, y: "100%" }
    : { opacity: 0.85, x: "100%" };

  const sheetAnimate = { opacity: 1, x: 0, y: 0 };

  const sheetExit = reduce
    ? { opacity: 0 }
    : isMobile
    ? { opacity: 0, y: "100%" }
    : { opacity: 0, x: "100%" };

  return (
    <AnimatePresence>
      {open && (
        <div
          key="drawer-root"
          className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            ref={backdropRef}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_DRAWER }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.div
            ref={sheetRef}
            initial={sheetInitial}
            animate={sheetAnimate}
            exit={sheetExit}
            transition={{ duration: reduce ? 0.14 : 0.3, ease: EASE_DRAWER }}
            className="relative z-10 w-full md:max-w-[440px] max-h-[90dvh] md:max-h-dvh md:h-dvh flex flex-col bg-[var(--surface)] border-t md:border-t-0 md:border-l border-[var(--border)] rounded-t-[20px] md:rounded-none shadow-[var(--shadow-lg)]"
          >
            <div
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              style={{ touchAction: "none" }}
              className="px-5 pt-3 pb-4 border-b border-[var(--border)] flex flex-col gap-2 shrink-0"
            >
              <div className="md:hidden mx-auto w-10 h-1 rounded-full bg-[var(--border-strong)]" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-[var(--ink)]">{title}</h2>
                  {subtitle && (
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="btn-press min-w-[44px] min-h-[44px] -mr-2 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <IconClose size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto scroll-contain p-5">{children}</div>

            {footer && (
              <div className="border-t border-[var(--border)] bg-[var(--bg)] p-5 pb-safe shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
