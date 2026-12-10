"use client";

import React, { useRef, useState } from "react";
import { sileo } from "sileo";
import { IconCheck, IconTrash, IconUpload } from "./Icons";

export function MediaUploader({
  value,
  onChange,
  endpoint = "/api/admin/media",
  folder = "studio",
  label = "Upload image or file",
  accept = "image/*,.svg,.pdf,.stl,.3mf",
  hint = "PNG, JPG, WEBP, SVG up to 15 MB",
}: {
  value?: string;
  onChange: (url: string) => void;
  endpoint?: "/api/admin/media" | "/api/uploads/public";
  folder?: string;
  label?: string;
  accept?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (endpoint === "/api/admin/media") {
        formData.append("folder", folder);
      }

      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Upload failed",
          description: data.error || "Unable to upload file.",
        });
        return;
      }

      onChange(data.asset.url);
      sileo.success({
        title: "File uploaded",
        description:
          data.asset.provider === "r2"
            ? "Stored on Cloudflare R2."
            : "Stored in studio media storage.",
      });
    } catch {
      sileo.error({
        title: "Upload failed",
        description: "Network error while uploading file.",
      });
    } finally {
      setUploading(false);
    }
  };

  const isImage =
    value && /\.(png|jpg|jpeg|webp|svg|gif|avif)(\?.*)?$/i.test(value);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="btn-press max-w-full min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)] text-sm font-medium text-[var(--ink)] text-left inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <IconUpload size={16} />
          <span>{uploading ? "Uploading…" : label}</span>
        </button>

        {value && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--surface-subtle)] border border-[var(--border)] max-w-full">
            {isImage ? (
              <img
                src={value}
                alt="Uploaded asset preview"
                className="w-8 h-8 rounded object-cover border border-[var(--border)] bg-white shrink-0"
              />
            ) : (
              <span className="text-[var(--ok)] shrink-0">
                <IconCheck size={16} />
              </span>
            )}
            <span className="text-xs font-mono text-[var(--ink-muted)] truncate max-w-[200px]">
              {value}
            </span>
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Remove uploaded file"
              className="p-1 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
            >
              <IconTrash size={14} />
            </button>
          </div>
        )}
      </div>
      {hint && <p className="text-xs text-[var(--ink-muted)]">{hint}</p>}
    </div>
  );
}
