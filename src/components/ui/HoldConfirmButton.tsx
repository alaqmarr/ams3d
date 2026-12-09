"use client";

import React, { useEffect, useRef, useState } from "react";

interface HoldConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  label?: string;
  holdingLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  className?: string;
}

export function HoldConfirmButton({
  onConfirm,
  label = "Hold to delete",
  holdingLabel = "Keep holding…",
  holdDurationMs = 1500,
  disabled = false,
  className = "",
}: HoldConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHold = () => {
    setHolding(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const startHold = () => {
    if (disabled || busy) return;
    setHolding(true);
    timerRef.current = setTimeout(async () => {
      setHolding(false);
      setBusy(true);
      try {
        await onConfirm();
      } finally {
        setBusy(false);
      }
    }, holdDurationMs);
  };

  return (
    <button
      type="button"
      disabled={disabled || busy}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          if (!holding) startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      aria-label={`${label} — press and hold to confirm`}
      className={`btn-press relative overflow-hidden min-h-[40px] px-4 rounded-[var(--radius-sm)] border border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)] text-sm font-medium select-none cursor-pointer disabled:opacity-50 ${holding ? "hold-btn-active" : ""} ${className}`}
    >
      <span
        aria-hidden="true"
        className="hold-fill-overlay pointer-events-none absolute inset-0 bg-[var(--danger)]"
      />
      <span className={`relative z-10 transition-colors duration-150 ${holding ? "text-white" : ""}`}>
        {busy ? "Removing…" : holding ? holdingLabel : label}
      </span>
    </button>
  );
}
