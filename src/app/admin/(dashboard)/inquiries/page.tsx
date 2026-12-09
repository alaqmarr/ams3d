"use client";

import React, { useEffect, useMemo, useState } from "react";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Fields";
import { IconExternalLink } from "@/components/ui/Icons";

interface InquiryRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  projectTitle: string;
  description: string;
  preferredMaterial: string;
  preferredColor: string;
  quantity: number;
  referenceFileUrl: string;
  pincode: string;
  status: "new" | "quoted" | "accepted" | "archived";
}

export default function AdminInquiriesPage() {
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] =
    useState<InquiryRow["status"]>("quoted");

  const load = async () => {
    const res = await fetch("/api/admin/inquiries");
    const data = await res.json();
    setRows(data.inquiries || []);
  };

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/admin/inquiries")
      .then((res) => res.json())
      .then((data) => {
        if (activeFlag) setRows(data.inquiries || []);
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return rows;
    return rows.filter((r) => r.status === statusFilter);
  }, [rows, statusFilter]);

  const updateStatus = async (id: string, status: InquiryRow["status"]) => {
    const res = await fetch(`/api/admin/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      sileo.success({ title: "Inquiry status updated" });
      await load();
    }
  };

  const deleteSingle = async (id: string) => {
    const res = await fetch(`/api/admin/inquiries/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      sileo.success({ title: "Inquiry deleted" });
      await load();
    }
  };

  const runBulk = async (
    action: string,
    data?: Record<string, unknown>,
    targetIds = selectedIds,
    msg = "Inquiries updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "inquiries",
        ids: targetIds,
        action,
        data,
      }),
    });
    if (!res.ok) {
      sileo.error({ title: "Bulk action failed" });
      return;
    }
    sileo.success({ title: msg });
    if (action === "delete") setSelectedIds([]);
    await load();
  };

  const allSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Custom print requests ({filtered.length})
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Review STL uploads, batch inquiries, and contact messages.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {filtered.length > 0 && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink)] cursor-pointer px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() =>
                  setSelectedIds(allSelected ? [] : filtered.map((r) => r.id))
                }
                className="w-4 h-4 accent-[var(--accent)]"
              />
              <span>Select all</span>
            </label>
          )}
          <div className="w-44">
            <Select
              aria-label="Filter inquiries by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="new">New</option>
              <option value="quoted">Quoted</option>
              <option value="accepted">Accepted</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
        </div>
      </div>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onBulkDelete={() =>
          runBulk("delete", undefined, selectedIds, "Selected inquiries deleted")
        }
      >
        <div className="inline-flex items-center gap-1.5">
          <select
            value={bulkStatus}
            onChange={(e) =>
              setBulkStatus(e.target.value as InquiryRow["status"])
            }
            aria-label="Bulk inquiry status"
            className="min-h-[34px] px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs"
          >
            <option value="new">New</option>
            <option value="quoted">Quoted</option>
            <option value="accepted">Accepted</option>
            <option value="archived">Archived</option>
          </select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              void runBulk("set_status", { status: bulkStatus }, selectedIds, "Inquiry status updated")
            }
          >
            Set status
          </Button>
        </div>
      </BulkActionBar>

      {filtered.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
          No custom print inquiries match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((inq) => (
            <div
              key={inq.id}
              className={`rounded-[var(--radius-lg)] border p-5 space-y-3 ${
                selectedIds.includes(inq.id)
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]/25"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(inq.id)}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(inq.id)
                          ? prev.filter((x) => x !== inq.id)
                          : [...prev, inq.id]
                      )
                    }
                    aria-label={`Select ${inq.projectTitle}`}
                    className="mt-1.5 w-4 h-4 accent-[var(--accent)] cursor-pointer"
                  />
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                        {inq.projectTitle}
                      </h2>
                      <Badge tone={inq.status === "new" ? "accent" : "neutral"}>
                        {inq.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] mt-1">
                      {inq.name} · {inq.email} {inq.phone ? `· ${inq.phone}` : ""}{" "}
                      {inq.pincode ? `· PIN ${inq.pincode}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-36">
                    <Select
                      aria-label="Inquiry status"
                      value={inq.status}
                      onChange={(e) =>
                        void updateStatus(
                          inq.id,
                          e.target.value as InquiryRow["status"]
                        )
                      }
                    >
                      <option value="new">New</option>
                      <option value="quoted">Quoted</option>
                      <option value="accepted">Accepted</option>
                      <option value="archived">Archived</option>
                    </Select>
                  </div>
                  <QuickDeleteButton
                    compact
                    onConfirm={() => deleteSingle(inq.id)}
                  />
                </div>
              </div>

              <p className="text-sm text-[var(--ink)] whitespace-pre-wrap pl-7">
                {inq.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)] pt-2 border-t border-[var(--border)] pl-7">
                <span>Qty: {inq.quantity}</span>
                {inq.preferredMaterial && (
                  <span>Material: {inq.preferredMaterial}</span>
                )}
                {inq.preferredColor && <span>Color: {inq.preferredColor}</span>}
                {inq.referenceFileUrl && (
                  <a
                    href={inq.referenceFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--accent)] font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    <span>Download reference file</span>
                    <IconExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
