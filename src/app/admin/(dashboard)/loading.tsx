import React from "react";

export default function AdminDashboardLoading() {
  return (
    <div className="flex flex-col gap-6">
      <div className="h-12 w-64 rounded-[var(--radius-md)] skeleton" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-[var(--radius-md)] skeleton" />
        ))}
      </div>
      <div className="h-64 rounded-[var(--radius-lg)] skeleton" />
    </div>
  );
}
