"use client";

import React, { useEffect, useState } from "react";
import { IconTrash } from "@/components/ui/Icons";

/**
 * Fast 2-click delete control: first click arms inline Confirm / Cancel for 4s,
 * second click runs onConfirm immediately without hold timers.
 */
export function QuickDeleteButton({
  onConfirm,
  label = "Delete",
  compact = false,
  disabled = false,
}: {
  onConfirm: () => Promise<void> | void;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setArmed(false);
    } finally {
      setBusy(false);
    }
  };

  if (armed) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleConfirm()}
          className="btn-press min-h-[32px] px-2.5 rounded-[var(--radius-sm)] bg-[var(--danger)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {busy ? "Deleting..." : "Confirm"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setArmed(false)}
          className="btn-press min-h-[32px] px-2 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={() => setArmed(true)}
      aria-label={label}
      className={`btn-press inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--danger)]/35 bg-[var(--surface)] hover:bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium cursor-pointer disabled:opacity-50 ${
        compact ? "min-h-[32px] px-2.5" : "min-h-[36px] px-3"
      }`}
    >
      <IconTrash size={13} />
      <span>{label}</span>
    </button>
  );
}
