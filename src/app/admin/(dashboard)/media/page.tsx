"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { Badge } from "@/components/ui/Primitives";
import { IconCopy } from "@/components/ui/Icons";

interface AssetRow {
  id: string;
  key: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  provider: "r2" | "local";
}

export default function AdminMediaPage() {
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = async () => {
    const res = await fetch("/api/admin/media");
    const data = await res.json();
    setAssets(data.assets || []);
  };

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/admin/media")
      .then((res) => res.json())
      .then((data) => {
        if (activeFlag) setAssets(data.assets || []);
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  const allSelected =
    assets.length > 0 && assets.every((a) => selectedIds.includes(a.id));

  const bulkDelete = async () => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "media",
        ids: selectedIds,
        action: "delete",
      }),
    });
    if (!res.ok) {
      sileo.error({ title: "Could not delete selected files" });
      return;
    }
    setSelectedIds([]);
    sileo.success({ title: "Selected files deleted" });
    await load();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Media library ({assets.length})
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Files upload to Cloudflare R2 when configured, or local storage otherwise.
          </p>
        </div>

        {assets.length > 0 && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink)] cursor-pointer px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() =>
                setSelectedIds(allSelected ? [] : assets.map((a) => a.id))
              }
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>Select all files</span>
          </label>
        )}
      </div>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onBulkDelete={bulkDelete}
        deleteLabel="Delete selected files"
      />

      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5">
        <MediaUploader
          endpoint="/api/admin/media"
          folder="library"
          value=""
          onChange={() => void load()}
          label="Upload image, logo, or 3D file"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets.map((asset) => {
          const isImg = asset.mimeType.startsWith("image/");
          const checked = selectedIds.includes(asset.id);
          return (
            <div
              key={asset.id}
              className={`rounded-[var(--radius-md)] border overflow-hidden flex flex-col ${
                checked
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]/25"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <div className="relative h-40 bg-[var(--surface-subtle)] flex items-center justify-center overflow-hidden">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      prev.includes(asset.id)
                        ? prev.filter((x) => x !== asset.id)
                        : [...prev, asset.id]
                    )
                  }
                  aria-label={`Select ${asset.filename}`}
                  className="absolute top-2.5 left-2.5 z-10 w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
                {isImg ? (
                  <img
                    src={asset.url}
                    alt={asset.filename}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-xs text-[var(--ink-muted)]">
                    {asset.mimeType}
                  </span>
                )}
              </div>

              <div className="p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--ink)] truncate">
                    {asset.filename}
                  </span>
                  <Badge tone={asset.provider === "r2" ? "ok" : "neutral"}>
                    {asset.provider.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(asset.url);
                      sileo.info({ title: "Copied asset URL" });
                    }}
                    className="text-xs font-medium text-[var(--ink)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconCopy size={13} />
                    <span>Copy URL</span>
                  </button>
                  <QuickDeleteButton
                    compact
                    onConfirm={async () => {
                      await fetch(
                        `/api/admin/media?id=${encodeURIComponent(asset.id)}`,
                        { method: "DELETE" }
                      );
                      setSelectedIds((prev) => prev.filter((x) => x !== asset.id));
                      sileo.success({ title: "File deleted" });
                      await load();
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
