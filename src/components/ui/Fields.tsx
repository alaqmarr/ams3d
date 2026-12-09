"use client";

import React, { useId } from "react";

interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
}

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    BaseFieldProps {}

export function Input({
  label,
  hint,
  error,
  required,
  className = "",
  id: providedId,
  ...rest
}: InputProps) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="text-sm font-medium text-[var(--ink)] flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-[var(--accent)]" aria-hidden="true">*</span>}
        </label>
      )}
      <input
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--radius-md)] bg-[var(--surface)] text-[var(--ink)] text-base border transition-colors duration-150 placeholder:text-[var(--ink-muted)]/70 disabled:bg-[var(--surface-subtle)] disabled:cursor-not-allowed ${
          error
            ? "border-[var(--danger)]"
            : "border-[var(--border-strong)] hover:border-[var(--ink-muted)] focus:border-[var(--accent)]"
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-[var(--danger)] font-medium">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export function Textarea({
  label,
  hint,
  error,
  required,
  className = "",
  id: providedId,
  rows = 3,
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="text-sm font-medium text-[var(--ink)] flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-[var(--accent)]" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full px-3.5 py-2.5 rounded-[var(--radius-md)] bg-[var(--surface)] text-[var(--ink)] text-base border transition-colors duration-150 placeholder:text-[var(--ink-muted)]/70 disabled:bg-[var(--surface-subtle)] ${
          error
            ? "border-[var(--danger)]"
            : "border-[var(--border-strong)] hover:border-[var(--ink-muted)] focus:border-[var(--accent)]"
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-[var(--danger)] font-medium">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {}

export function Select({
  label,
  hint,
  error,
  required,
  className = "",
  id: providedId,
  children,
  ...rest
}: SelectProps) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {label && (
        <label
          htmlFor={id}
          className="text-sm font-medium text-[var(--ink)] flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-[var(--accent)]" aria-hidden="true">*</span>}
        </label>
      )}
      <select
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] bg-[var(--surface)] text-[var(--ink)] text-base border transition-colors duration-150 ${
          error
            ? "border-[var(--danger)]"
            : "border-[var(--border-strong)] hover:border-[var(--ink-muted)] focus:border-[var(--accent)]"
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs text-[var(--danger)] font-medium">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-start justify-between gap-3 cursor-pointer select-none py-1">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[var(--ink)]">{label}</div>
        {description && (
          <div className="text-xs text-[var(--ink-muted)] mt-0.5">{description}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
          checked
            ? "bg-[var(--accent)] border-[var(--accent)]"
            : "bg-[var(--surface-subtle)] border-[var(--border-strong)]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[var(--ease-out)] ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </label>
  );
}
