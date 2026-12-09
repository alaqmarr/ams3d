"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { IconChevronDown } from "./Icons";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export interface AccordionItem {
  question: string;
  answer: string;
}

export function Accordion({ items }: { items: AccordionItem[] }) {
  const reduce = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={idx} className="py-1">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full min-h-[56px] py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
            >
              <span className="font-display font-semibold text-base sm:text-lg text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors duration-150">
                {item.question}
              </span>
              <span
                className={`shrink-0 w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] transition-transform duration-200 ease-[var(--ease-out)] ${
                  isOpen ? "rotate-180 bg-[var(--surface-subtle)] text-[var(--ink)]" : ""
                }`}
              >
                <IconChevronDown size={16} />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0.12 : 0.24, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <div className="pb-5 pr-10 text-sm sm:text-[15px] text-[var(--ink-muted)] leading-relaxed max-w-[70ch]">
                    {item.answer}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
