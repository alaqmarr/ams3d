"use client";

import React, { useId } from "react";
import { motion } from "motion/react";

export interface TabOption {
  id: string;
  label: string;
  badge?: string | number;
}

export function Tabs({
  tabs,
  activeId,
  onChange,
  className = "",
}: {
  tabs: TabOption[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const layoutGroup = useId();

  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap gap-1.5 p-1 rounded-[var(--radius-md)] bg-[var(--surface-subtle)] border border-[var(--border)] ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`btn-press relative min-h-[38px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors duration-150 ${
              active
                ? "text-[var(--ink)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`tab-pill-${layoutGroup}`}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-[var(--radius-sm)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`relative z-10 px-1.5 py-0.5 text-[11px] rounded-full tabular-nums transition-colors duration-150 ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-hover)]"
                    : "bg-[var(--bg)] text-[var(--ink-muted)]"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
