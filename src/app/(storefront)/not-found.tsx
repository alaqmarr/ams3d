import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function StorefrontNotFoundPage() {
  return (
    <section className="w-full flex items-center justify-center px-4 py-20 sm:py-28">
      <div className="max-w-md w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-4 shadow-[var(--shadow-sm)]">
        <span className="font-mono text-sm px-3 py-1 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
          404 · Page not found
        </span>
        <h1 className="font-display font-bold text-3xl text-[var(--ink)]">
          We could not find that item
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          The product or page link you opened may have moved or been updated.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/">
            <Button variant="primary">Go to Home</Button>
          </Link>
          <Link href="/products">
            <Button variant="secondary">Shop All Items</Button>
          </Link>
          <Link href="/cultural">
            <Button variant="ghost">Cultural Collection</Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
