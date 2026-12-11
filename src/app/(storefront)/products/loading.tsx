import React from "react";

export default function ProductsLoading() {
  return (
    <section className="w-full">
      {/* Dark Catalog Header Skeleton matching Storefront /products banner */}
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 bg-[var(--surface-dark)] text-[var(--ink-on-dark)] flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10">
        <div className="space-y-3 max-w-xl w-full">
          <div className="h-10 sm:h-12 w-72 sm:w-96 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
          <div className="h-5 w-full max-w-lg rounded bg-white/10 animate-pulse" />
        </div>
        <div className="h-11 w-56 rounded-[var(--radius-md)] bg-white/10 animate-pulse shrink-0" />
      </div>

      {/* Controls & Product Grid Skeleton */}
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 flex flex-col gap-8 lg:gap-10">
        <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="h-11 w-full max-w-lg rounded-[var(--radius-md)] skeleton" />
            <div className="flex gap-3">
              <div className="h-11 w-40 rounded-[var(--radius-md)] skeleton" />
              <div className="h-11 w-36 rounded-[var(--radius-md)] skeleton" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-9 w-28 rounded-[var(--radius-md)] skeleton" />
            ))}
          </div>
        </div>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
            >
              <div className="aspect-[5/4] skeleton" />
              <div className="p-5 space-y-3 flex-1 flex flex-col">
                <div className="h-3.5 w-1/3 rounded skeleton" />
                <div className="h-6 w-4/5 rounded skeleton" />
                <div className="h-4 w-full rounded skeleton" />
                <div className="h-9 w-2/3 rounded-[var(--radius-md)] skeleton mt-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
