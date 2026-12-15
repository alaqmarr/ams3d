import React from "react";

export function HeroShowcaseSkeleton() {
  return (
    <div className="w-full min-h-[76svh] bg-[#12100E] px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-20 flex flex-col justify-center gap-5 border-b border-white/10">
      <div className="h-7 w-48 rounded bg-white/10 animate-pulse" />
      <div className="h-14 sm:h-20 w-full max-w-2xl rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
      <div className="h-6 w-full max-w-xl rounded bg-white/10 animate-pulse" />
      <div className="flex flex-wrap gap-3 pt-2">
        <div className="h-12 w-44 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
        <div className="h-12 w-52 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
      </div>
    </div>
  );
}

export function SpotlightProductSkeleton() {
  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14">
      <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[400px]">
        <div className="lg:col-span-6 aspect-[16/11] lg:aspect-auto skeleton" />
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-14 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="h-4 w-32 rounded skeleton" />
            <div className="h-9 w-3/4 rounded-[var(--radius-md)] skeleton" />
            <div className="h-5 w-full rounded skeleton" />
          </div>
          <div className="flex gap-3">
            <div className="h-11 w-40 rounded-[var(--radius-md)] skeleton" />
            <div className="h-11 w-40 rounded-[var(--radius-md)] skeleton" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({
  count = 8,
  columns = 4,
}: {
  count?: number;
  columns?: 3 | 4;
}) {
  const gridCols =
    columns === 3
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 flex flex-col gap-8">
      <div className="h-24 w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] skeleton" />
      <div className={`w-full grid ${gridCols} gap-6 lg:gap-8`}>
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
          >
            <div className="aspect-[5/4] skeleton" />
            <div className="p-5 space-y-3 flex-1">
              <div className="h-3.5 w-1/3 rounded skeleton" />
              <div className="h-6 w-4/5 rounded skeleton" />
              <div className="h-4 w-full rounded skeleton" />
              <div className="h-9 w-2/3 rounded-[var(--radius-md)] skeleton mt-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilamentWallSkeleton() {
  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-12 lg:py-16">
      <div className="w-full rounded-[var(--radius-lg)] bg-[#141210] p-7 sm:p-10 lg:p-14 space-y-6">
        <div className="h-8 w-64 rounded bg-white/10 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RelatedProductsSkeleton() {
  return (
    <section className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-14 lg:py-20 space-y-8 border-t border-[var(--border)]">
      <div className="h-8 w-56 rounded skeleton" />
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
          >
            <div className="aspect-[5/4] skeleton" />
            <div className="p-5 space-y-2.5">
              <div className="h-3.5 w-1/3 rounded skeleton" />
              <div className="h-5 w-3/4 rounded skeleton" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FormCardSkeleton() {
  return (
    <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
      <div className="h-7 w-56 rounded skeleton" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-11 rounded-[var(--radius-md)] skeleton" />
        <div className="h-11 rounded-[var(--radius-md)] skeleton" />
      </div>
      <div className="h-28 rounded-[var(--radius-md)] skeleton" />
      <div className="h-12 w-full sm:w-52 rounded-[var(--radius-md)] skeleton" />
    </div>
  );
}

export function KpiCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
        >
          <div className="h-3.5 w-24 rounded skeleton" />
          <div className="h-8 w-28 rounded skeleton" />
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden divide-y divide-[var(--border)]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1 max-w-md">
            <div className="h-4 w-48 rounded skeleton" />
            <div className="h-3 w-72 rounded skeleton" />
          </div>
          <div className="h-8 w-24 rounded-[var(--radius-sm)] skeleton shrink-0" />
        </div>
      ))}
    </div>
  );
}
