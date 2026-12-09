import React from "react";

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "ok" | "warn" | "danger" | "info" | "dark";
  className?: string;
}) {
  const styles: Record<typeof tone, string> = {
    neutral: "bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--border)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent-hover)] border-[var(--accent)]/25",
    ok: "bg-[var(--ok-soft)] text-[var(--ok)] border-[var(--ok)]/25",
    warn: "bg-[var(--warn-soft)] text-[var(--warn)] border-[var(--warn)]/25",
    danger: "bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25",
    info: "bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/25",
    dark: "bg-[var(--surface-dark)] text-[var(--ink-on-dark)] border-[var(--surface-dark)]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[var(--radius-md)] bg-[var(--surface-subtle)] ${className}`}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-12 text-center flex flex-col items-center justify-center gap-3">
      {icon && (
        <div className="w-11 h-11 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-[var(--ink)]">{title}</h3>
      <p className="text-sm text-[var(--ink-muted)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
