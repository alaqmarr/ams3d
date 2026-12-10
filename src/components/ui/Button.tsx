"use client";

import React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "accent"
    | "whatsapp"
    | "whatsapp-outline"
    | "ghost"
    | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[var(--surface-dark)] text-[var(--ink-on-dark)] border border-[var(--surface-dark)] hover:opacity-90",
  secondary:
    "bg-[var(--surface)] text-[var(--ink)] border border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]",
  accent:
    "bg-[var(--accent)] text-white border border-[var(--accent)] hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)]",
  whatsapp:
    "bg-[var(--wa)] text-white border border-[var(--wa)] hover:bg-[var(--wa-hover)] hover:border-[var(--wa-hover)]",
  "whatsapp-outline":
    "bg-[var(--surface)] text-[var(--wa)] border border-[var(--wa)]/45 hover:bg-[var(--wa-soft)] hover:border-[var(--wa)]",
  ghost:
    "bg-transparent text-[var(--ink)] border border-transparent hover:bg-[var(--surface-subtle)]",
  danger:
    "bg-[var(--danger)] text-white border border-[var(--danger)] hover:opacity-90",
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "min-h-[38px] px-3.5 text-sm rounded-[var(--radius-sm)]",
  md: "min-h-[44px] px-5 text-[15px] rounded-[var(--radius-md)]",
  lg: "min-h-[48px] px-6 text-base rounded-[var(--radius-md)]",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  className = "",
  disabled,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`btn-press max-w-full inline-flex items-center justify-center gap-2 font-medium text-center leading-snug whitespace-normal sm:whitespace-nowrap cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading && (
        <span
          className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
