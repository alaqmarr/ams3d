"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { IconArrowRight, IconWhatsApp } from "@/components/ui/Icons";
import { Reveal } from "@/components/ui/MotionPrimitives";
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedColor } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

const FINISH_CLASS: Record<string, string> = {
  silk: "finish-silk",
  glossy: "finish-glossy",
  metallic: "finish-metallic",
};

function getMaterialNote(materialType: string, finish: string): string {
  const mat = materialType.toUpperCase();
  if (mat.includes("PETG")) {
    return "Extra strong and heat-resistant. Good for everyday stands, door plaques, and lamp shades.";
  }
  if (finish === "silk" || finish === "metallic") {
    return "Smooth glossy finish that catches the light. Great for calligraphy plaques, festive gifts, and accent lettering.";
  }
  if (mat.includes("WOOD")) {
    return "Warm wood-blend matte feel. Looks great on wall frames, family nameplates, and cultural decor.";
  }
  if (mat.includes("GLOW")) {
    return "Charges in room light and glows softly in the dark. Popular for kids' rooms, keychains, and night decor.";
  }
  return "Clean matte finish with sharp edges. Ideal for two-tone nameplates, gifts, and desk items.";
}

export function FilamentAtelierWall({
  colors,
  heading,
  subheading,
  contact,
  businessName,
}: {
  colors: HydratedColor[];
  heading: string;
  subheading: string;
  contact: SiteConfig["contact"];
  businessName: string;
}) {
  const [activeId, setActiveId] = useState(colors[0]?.id || "");
  const activeColor = colors.find((c) => c.id === activeId) || colors[0];
  const reduce = useReducedMotion();

  if (!activeColor) return null;

  const waUrl = buildWhatsAppUrl(
    contact,
    buildGeneralEnquiryMessage(
      businessName,
      `printing custom items in ${activeColor.name} (${activeColor.materialType} · ${activeColor.finish})`
    )
  );

  return (
    <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16">
      <Reveal>
        <div className="w-full rounded-[var(--radius-lg)] bg-[var(--surface-dark)] text-[var(--ink-on-dark)] p-6 sm:p-10 lg:p-12 space-y-8 shadow-[var(--shadow-md)]">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white">
              {heading}
            </h2>
            <p className="mt-2.5 text-base text-[var(--ink-on-dark-muted)]">
              {subheading}
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--ink-on-dark-muted)]">
            Click any color to preview · {colors.length} colors in stock
          </span>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Interactive Spool Grid */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {colors.map((c, idx) => {
              const isSelected = c.id === activeColor.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`p-4 text-left flex flex-col justify-between gap-4 rounded-[var(--radius-md)] border cursor-pointer transition-colors duration-150 ${
                    isSelected
                      ? "bg-white/[0.09] border-[var(--accent)]"
                      : "bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[var(--ink-on-dark-muted)]">
                      0{idx + 1}
                    </span>
                    {isSelected && (
                      <span className="text-xs font-mono font-medium text-[var(--accent-on-dark)]">
                        Selected
                      </span>
                    )}
                  </div>

                  <span
                    className={`w-full h-12 border border-white/15 block rounded-[var(--radius-sm)] ${
                      FINISH_CLASS[c.finish] || ""
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />

                  <div className="min-w-0">
                    <div className="font-display font-semibold text-sm text-white truncate">
                      {c.name}
                    </div>
                    <div className="text-xs text-[var(--ink-on-dark-muted)] mt-0.5 truncate">
                      {c.materialType} · {c.finish}
                    </div>
                    <div className="text-xs font-mono text-[var(--ink-on-dark-muted)] mt-1">
                      {c.hex.toUpperCase()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Spool Specification Bench */}
          <div className="lg:col-span-4 pt-6 border-t border-white/10 lg:pt-0 lg:border-t-0 lg:border-l lg:border-white/10 lg:pl-8 flex flex-col justify-between gap-6">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={activeColor.id}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-4"
              >
                <div className="flex items-center gap-4">
                  <span
                    className={`w-16 h-16 shrink-0 rounded-[var(--radius-md)] border border-white/20 ${
                      FINISH_CLASS[activeColor.finish] || ""
                    }`}
                    style={{ backgroundColor: activeColor.hex }}
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-2xl text-white">
                      {activeColor.name}
                    </h3>
                    <p className="font-mono text-xs text-[var(--ink-on-dark-muted)] mt-1">
                      {activeColor.materialType} · {activeColor.finish} finish ·{" "}
                      {activeColor.hex.toUpperCase()}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[var(--ink-on-dark-muted)] leading-relaxed">
                  {getMaterialNote(activeColor.materialType, activeColor.finish)}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-col gap-3 pt-5 border-t border-white/10">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <Button variant="whatsapp" fullWidth size="md">
                  <IconWhatsApp size={17} />
                  <span>Request {activeColor.name} on WhatsApp</span>
                </Button>
              </a>
              <Link href="/products" className="w-full">
                <Button
                  variant="secondary"
                  fullWidth
                  size="md"
                  className="!bg-transparent !text-white !border-white/25 hover:!bg-white/10"
                >
                  <span>Browse compatible products</span>
                  <IconArrowRight size={15} />
                </Button>
              </Link>
            </div>
          </div>
        </div>
        </div>
      </Reveal>
    </section>
  );
}
