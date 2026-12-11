import React from "react";

export default function StorefrontLoading() {
  return (
    <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 space-y-8">
      <div className="space-y-3 max-w-2xl">
        <div className="h-5 w-36 rounded skeleton" />
        <div className="h-11 w-full rounded-[var(--radius-md)] skeleton" />
        <div className="h-5 w-4/5 rounded skeleton" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-80 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
          >
            <div className="aspect-[5/4] skeleton" />
            <div className="p-5 space-y-2.5">
              <div className="h-4 w-1/3 rounded skeleton" />
              <div className="h-5 w-3/4 rounded skeleton" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
