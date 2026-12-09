"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { Badge } from "@/components/ui/Primitives";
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

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Bespoke print quotes &amp; inquiries
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Custom STL uploads, corporate batch requests, and contact messages.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
          No custom print inquiries submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((inq) => (
            <div
              key={inq.id}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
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

                <div className="w-40">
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
              </div>

              <p className="text-sm text-[var(--ink)] whitespace-pre-wrap">
                {inq.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)] pt-2 border-t border-[var(--border)]">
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
