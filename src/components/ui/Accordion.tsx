"use client";

import React, { useState } from "react";
import { IconChevronDown } from "./Icons";

export interface AccordionItem {
  question: string;
  answer: string;
}

export function Accordion({ items }: { items: AccordionItem[] }) {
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
            {isOpen && (
              <div className="pb-5 pr-10 text-sm sm:text-[15px] text-[var(--ink-muted)] leading-relaxed max-w-[70ch]">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
