"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { IconArrowRight, IconClose, IconWhatsApp } from "@/components/ui/Icons";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { SiteConfig } from "@/lib/settings";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const QUICK_TOPICS = [
  {
    label: "Custom Nameplate or Gift",
    topic: "custom multi-color nameplates or personalized 3D gifts",
    hint: "Custom text, two colors, bulk gift sets",
  },
  {
    label: "Send 3D File or Sketch",
    topic: "printing my custom 3D file or logo sketch",
    hint: "Fast quote, size check & color advice",
  },
  {
    label: "Cultural & Custom Gift Order",
    topic: "cultural or faith items, calligraphy plaques, or personalized gifts",
    hint: "Calligraphy plaques, lanterns, family gifts",
  },
  {
    label: "Chat Directly",
    topic: "a custom 3D printed order",
    hint: "Pricing, print time & color options",
  },
];

export function WhatsAppFloat({ config }: { config: SiteConfig }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="wa-float-root fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2.5">
      <AnimatePresence>
        {open && (
          <motion.div
            key="wa-concierge-popover"
            role="dialog"
            aria-label="Chat on WhatsApp"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.19, ease: EASE_OUT }}
            style={{ transformOrigin: "bottom right" }}
            className="w-[calc(100vw-2rem)] max-w-[340px] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-lg)] rounded-[var(--radius-md)] overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-[var(--surface-dark)] text-[var(--ink-on-dark)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-[var(--radius-sm)] bg-[var(--wa)] text-white flex items-center justify-center shrink-0">
                  <IconWhatsApp size={17} />
                </span>
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm text-white truncate">
                    {config.brand.businessName}
                  </div>
                  <div className="text-[11px] text-[var(--ink-on-dark-muted)] truncate">
                    Quick WhatsApp order help
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close WhatsApp concierge"
                className="p-1.5 text-[var(--ink-on-dark-muted)] hover:text-white cursor-pointer"
              >
                <IconClose size={16} />
              </button>
            </div>

            <div className="divide-y divide-[var(--border)] bg-[var(--surface)]">
              {QUICK_TOPICS.map((item) => (
                <a
                  key={item.label}
                  href={buildWhatsAppUrl(
                    config.contact,
                    buildGeneralEnquiryMessage(config.brand.businessName, item.topic)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg)] transition-colors duration-150 group"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--wa)] transition-colors duration-150">
                      {item.label}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] truncate">
                      {item.hint}
                    </div>
                  </div>
                  <IconArrowRight
                    size={15}
                    className="arrow-nudge text-[var(--ink-muted)] group-hover:text-[var(--wa)] shrink-0"
                  />
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Chat on WhatsApp"
        className="btn-press w-12 h-12 rounded-full justify-center px-0 sm:w-auto sm:h-auto sm:min-h-[46px] sm:px-4 sm:rounded-[var(--radius-md)] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white border border-black/15 shadow-[var(--shadow-lg)] inline-flex items-center gap-2.5 cursor-pointer"
      >
        <IconWhatsApp size={21} />
        <span className="hidden sm:inline text-sm font-semibold">Chat on WhatsApp</span>
      </button>
    </div>
  );
}
