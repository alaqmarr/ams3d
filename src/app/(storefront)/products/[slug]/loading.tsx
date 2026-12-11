import React from "react";

export default function ProductDetailLoading() {
  return (
    <div className="w-full">
      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-3 border-b border-[var(--border)] bg-[var(--surface)] flex items-center gap-2">
        <div className="h-4 w-12 rounded skeleton" />
        <span className="text-[var(--ink-muted)]">/</span>
        <div className="h-4 w-16 rounded skeleton" />
        <span className="text-[var(--ink-muted)]">/</span>
        <div className="h-4 w-44 rounded skeleton" />
      </div>

      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[5/4] w-full rounded-[var(--radius-lg)] border border-[var(--border)] skeleton" />
          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-[var(--radius-md)] skeleton"
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-6">
          <div className="flex justify-between gap-4">
            <div className="h-4 w-24 rounded skeleton" />
            <div className="h-4 w-32 rounded skeleton" />
          </div>
          <div className="h-10 w-4/5 rounded-[var(--radius-md)] skeleton" />
          <div className="h-5 w-full rounded skeleton" />
          <div className="h-9 w-36 rounded skeleton" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-20 rounded-[var(--radius-md)] skeleton" />
            <div className="h-20 rounded-[var(--radius-md)] skeleton" />
          </div>
          <div className="flex flex-wrap gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 w-32 rounded-full skeleton" />
            ))}
          </div>
          <div className="h-12 w-full rounded-[var(--radius-md)] skeleton" />
        </div>
      </div>
    </div>
  );
}
