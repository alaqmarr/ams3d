"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { HoldConfirmButton } from "@/components/ui/HoldConfirmButton";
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

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Media library (Cloudflare R2 &amp; studio assets)
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Uploads automatically target Cloudflare R2 when configured in Settings, or fall back to local disk storage.
        </p>
      </div>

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
          return (
            <div
              key={asset.id}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
            >
              <div className="h-40 bg-[var(--surface-subtle)] flex items-center justify-center overflow-hidden">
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
                  <HoldConfirmButton
                    label="Delete"
                    onConfirm={async () => {
                      await fetch(
                        `/api/admin/media?id=${encodeURIComponent(asset.id)}`,
                        { method: "DELETE" }
                      );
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
