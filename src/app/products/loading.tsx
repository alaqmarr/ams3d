import React from "react";

export default function ProductsLoading() {
  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 space-y-8">
      <div className="h-24 rounded-[var(--radius-lg)] skeleton" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-96 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
          >
            <div className="aspect-[5/4] skeleton" />
            <div className="p-5 space-y-3 flex-1">
              <div className="h-4 w-1/3 rounded skeleton" />
              <div className="h-6 w-3/4 rounded skeleton" />
              <div className="h-4 w-full rounded skeleton" />
              <div className="mt-auto h-10 rounded-[var(--radius-md)] skeleton" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
