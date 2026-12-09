"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-16 bg-[var(--bg)] text-[var(--ink)]">
      <div className="max-w-md w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-4 shadow-[var(--shadow-sm)]">
        <span className="font-mono text-sm px-3 py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
          500 · Studio error
        </span>
        <h1 className="font-display font-bold text-2xl text-[var(--ink)]">
          Something interrupted this view
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Retry loading this page or return to the main storefront.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button variant="accent" onClick={reset}>
            Retry view
          </Button>
          <Link href="/">
            <Button variant="secondary">Back to storefront</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
