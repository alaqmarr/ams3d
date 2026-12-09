"use client";

import React from "react";
import { QuickDeleteButton } from "./QuickDeleteButton";

export function BulkActionBar({
  count,
  onClear,
  onBulkDelete,
  deleteLabel = "Delete selected",
  children,
}: {
  count: number;
  onClear: () => void;
  onBulkDelete: () => Promise<void> | void;
  deleteLabel?: string;
  children?: React.ReactNode;
}) {
  if (count === 0) return null;

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--ink)]/20 bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--surface-dark)] text-white text-xs font-mono font-semibold tabular-nums">
          {count} selected
        </span>
        <button
          type="button"
          onClick={onClear}
          className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] underline cursor-pointer mr-1"
        >
          Clear
        </button>
        {children}
      </div>

      <QuickDeleteButton onConfirm={onBulkDelete} label={deleteLabel} />
    </div>
  );
}
