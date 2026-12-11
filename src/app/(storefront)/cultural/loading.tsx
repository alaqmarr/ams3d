import React from "react";

export default function CulturalLoading() {
  return (
    <section className="w-full">
      <div className="w-full min-h-[48svh] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 bg-[#12100E] border-b border-white/15 flex flex-col justify-center gap-5">
        <div className="h-7 w-52 rounded bg-white/10 animate-pulse" />
        <div className="h-14 w-full max-w-2xl rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
        <div className="h-6 w-full max-w-xl rounded bg-white/10 animate-pulse" />
        <div className="flex flex-wrap gap-3 pt-2">
          <div className="h-12 w-44 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
          <div className="h-12 w-60 rounded-[var(--radius-md)] bg-white/10 animate-pulse" />
        </div>
      </div>

      <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-14 py-10 lg:py-14 space-y-8">
        <div className="h-28 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] skeleton" />
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
            >
              <div className="aspect-[5/4] skeleton" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-1/3 rounded skeleton" />
                <div className="h-6 w-3/4 rounded skeleton" />
                <div className="h-9 w-1/2 rounded skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
