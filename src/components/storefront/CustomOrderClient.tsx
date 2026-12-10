"use client";

import React, { useState } from "react";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Fields";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { IconCheck, IconWhatsApp } from "@/components/ui/Icons";
import { buildCustomBriefMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { HydratedColor } from "@/lib/catalog";
import type { SiteConfig } from "@/lib/settings";

export function CustomOrderClient({
  colors,
  contact,
  businessName = "AMS 3D Printing",
}: {
  colors: HydratedColor[];
  contact?: SiteConfig["contact"];
  businessName?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [description, setDescription] = useState("");
  const [preferredMaterial, setPreferredMaterial] = useState("PLA+");
  const [preferredColor, setPreferredColor] = useState(colors[0]?.name || "");
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState("");
  const [referenceFileUrl, setReferenceFileUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          projectTitle,
          description,
          preferredMaterial,
          preferredColor,
          quantity: Number(quantity) || 1,
          referenceFileUrl,
          pincode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Could not submit request",
          description: data.error || "Please check all fields.",
        });
        return;
      }
      setSubmittedId(data.id);
      sileo.success({
        title: "Custom request received",
        description:
          "Your request is in. I'll review the details and reply soon with print time and pricing.",
      });
    } catch {
      sileo.error({
        title: "Network error",
        description: "Unable to reach the server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const liveWaUrl = buildWhatsAppUrl(
    contact,
    buildCustomBriefMessage({
      businessName,
      referenceId: submittedId ? submittedId.slice(0, 8).toUpperCase() : undefined,
      name: name.trim() || undefined,
      projectTitle: projectTitle.trim() || "Custom 3D Print Enquiry",
      description: description.trim() || undefined,
      material: preferredMaterial,
      color: preferredColor,
      quantity: Number(quantity) || 1,
      pincode: pincode.trim() || undefined,
    })
  );

  if (submittedId) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-[var(--ok)]/30 bg-[var(--ok-soft)] p-8 text-center flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-[var(--ok)] text-white flex items-center justify-center">
          <IconCheck size={22} />
        </div>
        <h2 className="font-display font-bold text-2xl text-[var(--ink)]">
          Quote request logged
        </h2>
        <p className="text-sm text-[var(--ink-muted)] max-w-md">
          Reference <span className="font-mono font-semibold text-[var(--ink)]">{submittedId.slice(0, 8).toUpperCase()}</span>. I&apos;ll email or message you with material options, print time, and pricing.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          <a href={liveWaUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="whatsapp">
              <IconWhatsApp size={17} />
              <span>Fast-track on WhatsApp</span>
            </Button>
          </a>
          <Button
            variant="secondary"
            onClick={() => {
              setSubmittedId(null);
              setProjectTitle("");
              setDescription("");
              setReferenceFileUrl("");
            }}
          >
            Submit another project
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col gap-5 shadow-[var(--shadow-sm)]"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Your full name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Rohan Sharma"
        />
        <Input
          label="Email address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Phone / WhatsApp"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 …"
        />
        <Input
          label="Delivery PIN code"
          value={pincode}
          onChange={(e) => setPincode(e.target.value)}
          placeholder="e.g. 500015"
        />
      </div>

      <Input
        label="Project or custom item title"
        required
        value={projectTitle}
        onChange={(e) => setProjectTitle(e.target.value)}
        placeholder="e.g. Custom two-color desk nameplate or small gift set"
      />

      <Textarea
        label="Specifications, dimensions, and personalization notes"
        required
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Describe target dimensions in mm, names/logos to emboss, indoor vs outdoor use, or deadline…"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Select
          label="Preferred material"
          value={preferredMaterial}
          onChange={(e) => setPreferredMaterial(e.target.value)}
        >
          <option value="PLA+">PLA+ (Matte &amp; Standard)</option>
          <option value="PETG">PETG (Tough &amp; Heat-resistant)</option>
          <option value="Silk PLA">Silk PLA (Metallic sheen)</option>
          <option value="Wood PLA">Wood-Fill PLA</option>
          <option value="TPU">TPU (Flexible)</option>
        </Select>

        <Select
          label="Preferred filament color"
          value={preferredColor}
          onChange={(e) => setPreferredColor(e.target.value)}
        >
          {colors.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name} ({c.materialType})
            </option>
          ))}
          <option value="Multi-color / Custom">Multi-color / Custom match</option>
        </Select>

        <Input
          label="Estimated quantity"
          type="number"
          min={1}
          max={10000}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-[var(--ink)]">
          Upload STL, 3MF, PDF, or logo sketch (optional)
        </span>
        <MediaUploader
          endpoint="/api/uploads/public"
          value={referenceFileUrl}
          onChange={setReferenceFileUrl}
          label="Attach 3D file or reference image"
          hint="STL, 3MF, OBJ, SVG, PNG, JPG, or PDF up to 10 MB"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <Button type="submit" variant="accent" size="lg" loading={submitting}>
          Send custom print request
        </Button>
        <a
          href={liveWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full"
        >
          <Button type="button" variant="whatsapp" size="lg" fullWidth>
            <IconWhatsApp size={18} />
            <span>Send brief directly on WhatsApp</span>
          </Button>
        </a>
      </div>
    </form>
  );
}
