"use client";

import React, { useState } from "react";
import { Button } from "./Button";
import { IconCheck, IconMapPin, IconTruck } from "./Icons";
import { formatMoney } from "@/lib/format";
import type { PincodeValidationResult } from "@/lib/pincode";

export function PincodeChecker({
  subtotalPaise = 0,
  currencySymbol = "₹",
  initialPincode = "",
  onValidated,
  compact = false,
}: {
  subtotalPaise?: number;
  currencySymbol?: string;
  initialPincode?: string;
  onValidated?: (result: PincodeValidationResult) => void;
  compact?: boolean;
}) {
  const [pincode, setPincode] = useState(initialPincode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PincodeValidationResult | null>(null);

  const checkPin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = pincode.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await fetch("/api/shipping/validate-pincode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode: trimmed, subtotalPaise }),
      });
      const data = (await res.json()) as PincodeValidationResult;
      setResult(data);
      if (onValidated) onValidated(data);
    } catch {
      setResult({
        serviceable: false,
        pincode: trimmed,
        city: "",
        state: "",
        zone: "",
        codAvailable: false,
        extraFeePaise: 0,
        etaDays: null,
        matchedRule: "",
        message: "Unable to verify PIN code right now. Please try again.",
        shippingMethods: [],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)] mb-2">
        <IconMapPin size={16} className="text-[var(--accent)] shrink-0" />
        <span>Check delivery to your PIN code</span>
      </div>

      <form
        onSubmit={checkPin}
        className={`flex flex-col ${compact ? "xl:flex-row" : "sm:flex-row"} gap-2`}
      >
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          value={pincode}
          onChange={(e) => setPincode(e.target.value)}
          placeholder="Enter PIN code (e.g. 500015)"
          aria-label="Postal PIN code"
          className="min-w-0 w-full flex-1 min-h-[44px] px-3.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] font-mono text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
        />
        <Button type="submit" variant="secondary" loading={loading}>
          Verify PIN
        </Button>
      </form>

      {result && (
        <div
          className={`mt-3 rounded-[var(--radius-sm)] p-3 text-sm border ${
            result.serviceable
              ? "bg-[var(--ok-soft)] border-[var(--ok)]/25 text-[var(--ink)]"
              : "bg-[var(--danger-soft)] border-[var(--danger)]/25 text-[var(--danger)]"
          }`}
        >
          <div className="flex items-start gap-2">
            {result.serviceable ? (
              <IconCheck size={16} className="text-[var(--ok)] mt-0.5 shrink-0" />
            ) : (
              <IconTruck size={16} className="text-[var(--danger)] mt-0.5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium leading-snug">{result.message}</p>
              {result.serviceable && result.shippingMethods.length > 0 && (
                <div className="mt-2 pt-2 border-t border-black/10 flex flex-col gap-1">
                  {result.shippingMethods.slice(0, 3).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]"
                    >
                      <span className="truncate">
                        {m.name} ({m.minDays} to {m.maxDays} days)
                      </span>
                      <span className="font-mono font-medium text-[var(--ink)] tabular-nums shrink-0">
                        {m.costPaise === 0
                          ? "Free"
                          : formatMoney(m.costPaise, currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
