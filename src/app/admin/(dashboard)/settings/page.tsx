"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { HoldConfirmButton } from "@/components/ui/HoldConfirmButton";
import { Input, Select, Switch, Textarea } from "@/components/ui/Fields";
import { MapPinPicker } from "@/components/ui/MapPinPicker";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { Badge } from "@/components/ui/Primitives";
import { Tabs } from "@/components/ui/Tabs";
import { IconPlus, IconTrash } from "@/components/ui/Icons";
import type { SiteConfig } from "@/lib/settings";

interface R2Status {
  configured: boolean;
  provider: "r2" | "local";
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

interface RedisStats {
  mode: "redis" | "memory_fallback";
  usedMemoryBytes: number;
  usedMemoryHuman: string;
  maxMemoryBytes: number;
  maxMemoryHuman: string;
  keyCount: number;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function AdminSettingsPage() {
  const [tab, setTab] = useState("brand");
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [r2Status, setR2Status] = useState<R2Status | null>(null);
  const [redisStats, setRedisStats] = useState<RedisStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [saving, setSaving] = useState(false);

  // R2 form inputs
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2BucketName, setR2BucketName] = useState("");
  const [r2PublicUrl, setR2PublicUrl] = useState("");
  const [testingR2, setTestingR2] = useState(false);
  const [mapsApiKey, setMapsApiKey] = useState("");
  const [mapsConfigured, setMapsConfigured] = useState(false);
  const [testingMaps, setTestingMaps] = useState(false);
  const [instagramInput, setInstagramInput] = useState("");

  // New Admin User inputs
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "super_admin">("admin");

  const loadAll = async () => {
    const [sRes, iRes, uRes] = await Promise.all([
      fetch("/api/admin/settings"),
      fetch("/api/admin/settings/integrations"),
      fetch("/api/admin/users"),
    ]);
    if (sRes.ok) {
      const sData = await sRes.json();
      setConfig(sData.config);
      setInstagramInput((sData.config?.contact?.instagramHandles || []).join(", "));
    }
    if (iRes.ok) {
      const iData = await iRes.json();
      setR2Status(iData.r2);
      setRedisStats(iData.redis);
      if (iData.r2) {
        setR2AccountId(iData.r2.accountId || "");
        setR2AccessKeyId(iData.r2.accessKeyId || "");
        setR2SecretAccessKey(iData.r2.secretAccessKey || "");
        setR2BucketName(iData.r2.bucketName || "");
        setR2PublicUrl(iData.r2.publicUrl || "");
      }
      if (iData.maps) {
        setMapsConfigured(Boolean(iData.maps.configured));
        setMapsApiKey(iData.maps.maskedKey || "");
      }
    }
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
    }
  };

  useEffect(() => {
    let activeFlag = true;
    Promise.all([
      fetch("/api/admin/settings"),
      fetch("/api/admin/settings/integrations"),
      fetch("/api/admin/users"),
    ])
      .then(async ([sRes, iRes, uRes]) => {
        if (!activeFlag) return;
        if (sRes.ok) {
          const sData = await sRes.json();
          setConfig(sData.config);
          setInstagramInput((sData.config?.contact?.instagramHandles || []).join(", "));
        }
        if (iRes.ok) {
          const iData = await iRes.json();
          setR2Status(iData.r2);
          setRedisStats(iData.redis);
          if (iData.r2) {
            setR2AccountId(iData.r2.accountId || "");
            setR2AccessKeyId(iData.r2.accessKeyId || "");
            setR2SecretAccessKey(iData.r2.secretAccessKey || "");
            setR2BucketName(iData.r2.bucketName || "");
            setR2PublicUrl(iData.r2.publicUrl || "");
          }
          if (iData.maps) {
            setMapsConfigured(Boolean(iData.maps.configured));
            setMapsApiKey(iData.maps.maskedKey || "");
          }
        }
        if (uRes.ok) {
          const uData = await uRes.json();
          setUsers(uData.users || []);
        }
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  const saveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Save failed",
          description: data.error || "Check field values.",
        });
        return;
      }
      setConfig(data.config);
      sileo.success({ title: "Site settings saved & cache updated" });
    } finally {
      setSaving(false);
    }
  };

  const saveR2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: r2AccountId,
          accessKeyId: r2AccessKeyId,
          secretAccessKey: r2SecretAccessKey,
          bucketName: r2BucketName,
          publicUrl: r2PublicUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Invalid R2 credentials",
          description: data.error || "Check all 5 R2 fields.",
        });
        return;
      }
      setR2Status(data.r2);
      sileo.success({
        title: "R2 credentials encrypted & saved in SQLite",
      });
    } finally {
      setSaving(false);
    }
  };

  const testR2 = async () => {
    setTestingR2(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_r2" }),
      });
      const data = await res.json();
      if (data.ok) {
        sileo.success({ title: "R2 connected", description: data.message });
      } else {
        sileo.error({ title: "R2 check failed", description: data.message });
      }
    } finally {
      setTestingR2(false);
    }
  };

  const saveMapsKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_maps_key", apiKey: mapsApiKey }),
      });
      const data = await res.json();
      if (res.ok && data.maps) {
        setMapsConfigured(Boolean(data.maps.configured));
        setMapsApiKey(data.maps.maskedKey || "");
        sileo.success({ title: "Maps API key encrypted & saved" });
      } else {
        sileo.error({ title: "Failed to save Maps API key" });
      }
    } finally {
      setSaving(false);
    }
  };

  const testMaps = async () => {
    setTestingMaps(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_maps" }),
      });
      const data = await res.json();
      if (data.ok) {
        sileo.success({ title: "Map tiles active", description: data.message });
      } else {
        sileo.error({ title: "Map tile check failed", description: data.message });
      }
    } finally {
      setTestingMaps(false);
    }
  };

  const flushRedis = async () => {
    const res = await fetch("/api/admin/settings/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "flush_cache" }),
    });
    const data = await res.json();
    if (res.ok) {
      setRedisStats(data.redis);
      sileo.success({ title: "Redis cache flushed" });
    }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: "Failed to add user", description: data.error });
      return;
    }
    sileo.success({ title: "Admin user created" });
    setNewUserName("");
    setNewUserEmail("");
    setNewUserPassword("");
    await loadAll();
  };

  if (!config) {
    return (
      <div className="p-8 text-sm text-[var(--ink-muted)]">
        Loading studio configuration…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Dynamic site configuration
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Control branding, logo, contact info, homepage copy, colors, encrypted R2 credentials, and admin access.
          </p>
        </div>
        <Button variant="accent" loading={saving} onClick={() => void saveConfig()}>
          Save all site settings
        </Button>
      </div>

      <Tabs
        tabs={[
          { id: "brand", label: "Brand & Logo" },
          { id: "contact", label: "Contact & Studio Pin" },
          { id: "homepage", label: "Homepage & FAQs" },
          { id: "cultural", label: "Cultural & Faiths" },
          { id: "theme", label: "Colors & Theme" },
          { id: "integrations", label: "R2, Maps & Redis" },
          { id: "users", label: "SEO & Admin Users" },
        ]}
        activeId={tab}
        onChange={setTab}
      />

      {tab === "brand" && (
        <form
          onSubmit={saveConfig}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Business name"
              value={config.brand.businessName}
              onChange={(e) =>
                setConfig({
                  ...config,
                  brand: { ...config.brand, businessName: e.target.value },
                })
              }
            />
            <Input
              label="Developed / Built by credit"
              value={config.brand.developedBy}
              onChange={(e) =>
                setConfig({
                  ...config,
                  brand: { ...config.brand, developedBy: e.target.value },
                })
              }
            />
          </div>

          <Input
            label="Brand tagline"
            value={config.brand.tagline}
            onChange={(e) =>
              setConfig({
                ...config,
                brand: { ...config.brand, tagline: e.target.value },
              })
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Currency symbol"
              value={config.brand.currencySymbol}
              onChange={(e) =>
                setConfig({
                  ...config,
                  brand: { ...config.brand, currencySymbol: e.target.value },
                })
              }
            />
            <Input
              label="Currency code (ISO)"
              value={config.brand.currencyCode}
              onChange={(e) =>
                setConfig({
                  ...config,
                  brand: { ...config.brand, currencyCode: e.target.value },
                })
              }
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            <div>
              <div className="text-sm font-medium text-[var(--ink)] mb-2">
                Light Surface Logo (Navbar / Header)
              </div>
              <MediaUploader
                endpoint="/api/admin/media"
                folder="brand"
                value={config.brand.logoUrl}
                onChange={(url) =>
                  setConfig({
                    ...config,
                    brand: { ...config.brand, logoUrl: url },
                  })
                }
                label="Upload light logo"
              />
            </div>

            <div>
              <div className="text-sm font-medium text-[var(--ink)] mb-2">
                Dark Surface Logo (Footer / Dark Bands)
              </div>
              <MediaUploader
                endpoint="/api/admin/media"
                folder="brand"
                value={config.brand.logoDarkUrl || ""}
                onChange={(url) =>
                  setConfig({
                    ...config,
                    brand: { ...config.brand, logoDarkUrl: url },
                  })
                }
                label="Upload dark logo"
              />
            </div>

            <div>
              <div className="text-sm font-medium text-[var(--ink)] mb-2">
                Custom Favicon (optional)
              </div>
              <MediaUploader
                endpoint="/api/admin/media"
                folder="brand"
                value={config.brand.faviconUrl}
                onChange={(url) =>
                  setConfig({
                    ...config,
                    brand: { ...config.brand, faviconUrl: url },
                  })
                }
                label="Upload square icon"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Switch
              checked={config.shipping.allowCod}
              onChange={(v) =>
                setConfig({
                  ...config,
                  shipping: { ...config.shipping, allowCod: v },
                })
              }
              label="Enable Cash on Delivery"
            />
            <Input
              label="Direct Studio UPI ID"
              value={config.shipping.upiId}
              onChange={(e) =>
                setConfig({
                  ...config,
                  shipping: { ...config.shipping, upiId: e.target.value },
                })
              }
              placeholder="ams3d@upi"
              className="font-mono"
            />
            <Input
              label="UPI Payee Name"
              value={config.shipping.upiDisplayName}
              onChange={(e) =>
                setConfig({
                  ...config,
                  shipping: {
                    ...config.shipping,
                    upiDisplayName: e.target.value,
                  },
                })
              }
            />
          </div>

          <Button type="submit" variant="accent" loading={saving}>
            Save brand settings
          </Button>
        </form>
      )}

      {tab === "contact" && (
        <form
          onSubmit={saveConfig}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Contact email"
              value={config.contact.email}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, email: e.target.value },
                })
              }
            />
            <Input
              label="Phone number"
              value={config.contact.phone}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, phone: e.target.value },
                })
              }
            />
            <Input
              label="WhatsApp number"
              value={config.contact.whatsappNumber}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, whatsappNumber: e.target.value },
                })
              }
              placeholder="e.g. 919876543210"
              hint="Used by all WhatsApp order and chat buttons across the site."
            />
          </div>

          <Input
            label="Studio street address"
            value={config.contact.addressLine}
            onChange={(e) =>
              setConfig({
                ...config,
                contact: { ...config.contact, addressLine: e.target.value },
              })
            }
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input
              label="City"
              value={config.contact.city}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, city: e.target.value },
                })
              }
            />
            <Input
              label="State"
              value={config.contact.state}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, state: e.target.value },
                })
              }
            />
            <Input
              label="PIN code"
              value={config.contact.pincode}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, pincode: e.target.value },
                })
              }
              className="font-mono"
            />
            <Input
              label="GSTIN (optional)"
              value={config.contact.gstNumber}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, gstNumber: e.target.value },
                })
              }
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Weekday hours"
              value={config.contact.hoursWeekday}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, hoursWeekday: e.target.value },
                })
              }
            />
            <Input
              label="Weekend hours"
              value={config.contact.hoursWeekend}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, hoursWeekend: e.target.value },
                })
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Instagram handles (comma-separated)"
              value={instagramInput}
              onChange={(e) => {
                const raw = e.target.value;
                setInstagramInput(raw);
                const handles = raw
                  .split(",")
                  .map((s) => s.trim().replace(/^@/, ""))
                  .filter(Boolean);
                setConfig({
                  ...config,
                  contact: {
                    ...config.contact,
                    instagramHandles: handles,
                    instagramUrl: handles[0]
                      ? `https://instagram.com/${handles[0]}`
                      : "",
                  },
                });
              }}
              placeholder="ams3d.in, ams3d.store, ams3d.shop"
            />
            <Input
              label="YouTube URL"
              value={config.contact.youtubeUrl}
              onChange={(e) =>
                setConfig({
                  ...config,
                  contact: { ...config.contact, youtubeUrl: e.target.value },
                })
              }
            />
          </div>

          <MapPinPicker
            lat={config.contact.studioLat}
            lng={config.contact.studioLng}
            onChange={(loc) =>
              setConfig({
                ...config,
                contact: {
                  ...config.contact,
                  studioLat: loc.lat,
                  studioLng: loc.lng,
                },
              })
            }
            title="Pin studio pickup & contact map location"
          />

          <Button type="submit" variant="accent" loading={saving}>
            Save contact &amp; studio location
          </Button>
        </form>
      )}

      {tab === "homepage" && (
        <form
          onSubmit={saveConfig}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
        >
          <Input
            label="Top announcement bar"
            value={config.homepage.announcementBar}
            onChange={(e) =>
              setConfig({
                ...config,
                homepage: { ...config.homepage, announcementBar: e.target.value },
              })
            }
          />
          <Input
            label="Hero headline"
            value={config.homepage.heroTitle}
            onChange={(e) =>
              setConfig({
                ...config,
                homepage: { ...config.homepage, heroTitle: e.target.value },
              })
            }
          />
          <Textarea
            label="Hero subtitle"
            rows={2}
            value={config.homepage.heroSubtitle}
            onChange={(e) =>
              setConfig({
                ...config,
                homepage: { ...config.homepage, heroSubtitle: e.target.value },
              })
            }
            hint="Tip: use {city} to insert your saved Contact city automatically."
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Primary CTA button"
              value={config.homepage.heroPrimaryCta}
              onChange={(e) =>
                setConfig({
                  ...config,
                  homepage: { ...config.homepage, heroPrimaryCta: e.target.value },
                })
              }
            />
            <Input
              label="Secondary CTA button"
              value={config.homepage.heroSecondaryCta}
              onChange={(e) =>
                setConfig({
                  ...config,
                  homepage: {
                    ...config.homepage,
                    heroSecondaryCta: e.target.value,
                  },
                })
              }
            />
            <Input
              label="Default 3D preview text"
              value={config.homepage.heroDefaultText}
              onChange={(e) =>
                setConfig({
                  ...config,
                  homepage: { ...config.homepage, heroDefaultText: e.target.value },
                })
              }
            />
          </div>

          {/* Dynamic FAQs */}
          <div className="pt-4 border-t border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-[var(--ink)]">
                Storefront FAQs
              </h2>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setConfig({
                    ...config,
                    homepage: {
                      ...config.homepage,
                      faqs: [
                        ...config.homepage.faqs,
                        { question: "New question?", answer: "Answer here." },
                      ],
                    },
                  })
                }
              >
                <IconPlus size={14} />
                Add FAQ
              </Button>
            </div>

            {config.homepage.faqs.map((faq, idx) => (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--ink-muted)]">
                    FAQ #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        homepage: {
                          ...config.homepage,
                          faqs: config.homepage.faqs.filter((_, i) => i !== idx),
                        },
                      })
                    }
                    className="text-xs text-[var(--danger)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconTrash size={13} />
                    Remove
                  </button>
                </div>
                <Input
                  value={faq.question}
                  onChange={(e) => {
                    const next = [...config.homepage.faqs];
                    next[idx] = { ...next[idx], question: e.target.value };
                    setConfig({
                      ...config,
                      homepage: { ...config.homepage, faqs: next },
                    });
                  }}
                />
                <Textarea
                  rows={2}
                  value={faq.answer}
                  onChange={(e) => {
                    const next = [...config.homepage.faqs];
                    next[idx] = { ...next[idx], answer: e.target.value };
                    setConfig({
                      ...config,
                      homepage: { ...config.homepage, faqs: next },
                    });
                  }}
                />
              </div>
            ))}
          </div>

          <Button type="submit" variant="accent" loading={saving}>
            Save homepage content
          </Button>
        </form>
      )}

      {tab === "cultural" && (
        <form
          onSubmit={saveConfig}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Cultural &amp; Multi-Faith Section Customization
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Customize hero artwork, copy, WhatsApp prompt, homepage showcase, and the religion/tradition filter tabs shown on the Cultural page.
              </p>
            </div>
            <Switch
              checked={config.cultural.enabled}
              onChange={(checked) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, enabled: checked },
                })
              }
              label="Show Cultural tab in storefront"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Navbar tab label"
              value={config.cultural.navLabel}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, navLabel: e.target.value },
                })
              }
            />
            <Input
              label="Hero eyebrow badge"
              value={config.cultural.eyebrow}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, eyebrow: e.target.value },
                })
              }
            />
          </div>

          <Input
            label="Cultural page hero heading"
            value={config.cultural.heroTitle}
            onChange={(e) =>
              setConfig({
                ...config,
                cultural: { ...config.cultural, heroTitle: e.target.value },
              })
            }
          />

          <Textarea
            label="Cultural page hero subtitle"
            rows={2}
            value={config.cultural.heroSubtitle}
            onChange={(e) =>
              setConfig({
                ...config,
                cultural: { ...config.cultural, heroSubtitle: e.target.value },
              })
            }
          />

          <div>
            <div className="text-sm font-medium text-[var(--ink)] mb-2">
              Cultural Hero Background Image
            </div>
            <MediaUploader
              endpoint="/api/admin/media"
              folder="cultural"
              value={config.cultural.heroImageUrl}
              onChange={(url) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, heroImageUrl: url },
                })
              }
              label="Upload cultural hero photo"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Hero bottom strip (left)"
              value={config.cultural.heroStripLeft}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, heroStripLeft: e.target.value },
                })
              }
            />
            <Input
              label="Hero bottom strip (right)"
              value={config.cultural.heroStripRight}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, heroStripRight: e.target.value },
                })
              }
            />
          </div>

          <Input
            label="WhatsApp enquiry prompt topic"
            value={config.cultural.whatsappPrompt}
            onChange={(e) =>
              setConfig({
                ...config,
                cultural: { ...config.cultural, whatsappPrompt: e.target.value },
              })
            }
          />

          <div className="pt-4 border-t border-[var(--border)] space-y-4">
            <h3 className="font-display font-semibold text-base text-[var(--ink)]">
              Homepage Cultural Section
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Homepage section heading"
                value={config.cultural.homeHeading}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cultural: { ...config.cultural, homeHeading: e.target.value },
                  })
                }
              />
              <Input
                label="Homepage CTA label"
                value={config.cultural.homeCtaLabel}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cultural: { ...config.cultural, homeCtaLabel: e.target.value },
                  })
                }
              />
            </div>
            <Textarea
              label="Homepage section description"
              rows={2}
              value={config.cultural.homeBody}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cultural: { ...config.cultural, homeBody: e.target.value },
                })
              }
            />
          </div>

          <div className="pt-4 border-t border-[var(--border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                  Religions &amp; Cultural Filter Tabs
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Products tagged with a matching tradition ID, or matching any keyword, appear under these filter tabs.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setConfig({
                    ...config,
                    cultural: {
                      ...config.cultural,
                      traditions: [
                        ...config.cultural.traditions,
                        {
                          id: `tradition-${Date.now().toString().slice(-4)}`,
                          label: "New Tradition",
                          description: "Describe items crafted for this tradition.",
                          keywords: ["custom"],
                        },
                      ],
                    },
                  })
                }
              >
                <IconPlus size={14} />
                Add tradition / faith
              </Button>
            </div>

            {config.cultural.traditions.map((tr, idx) => (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--ink-muted)]">
                    Tab #{idx + 1} · ID: {tr.id || "—"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        cultural: {
                          ...config.cultural,
                          traditions: config.cultural.traditions.filter(
                            (_, i) => i !== idx
                          ),
                        },
                      })
                    }
                    className="text-xs text-[var(--danger)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconTrash size={13} />
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Tab Label (e.g. Islamic & Eid)"
                    value={tr.label}
                    onChange={(e) => {
                      const next = [...config.cultural.traditions];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setConfig({
                        ...config,
                        cultural: { ...config.cultural, traditions: next },
                      });
                    }}
                  />
                  <Input
                    label="ID Slug (e.g. islamic)"
                    value={tr.id}
                    className="font-mono"
                    onChange={(e) => {
                      const next = [...config.cultural.traditions];
                      next[idx] = {
                        ...next[idx],
                        id: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, "-"),
                      };
                      setConfig({
                        ...config,
                        cultural: { ...config.cultural, traditions: next },
                      });
                    }}
                  />
                </div>

                <Input
                  label="Short subtitle"
                  value={tr.description}
                  onChange={(e) => {
                    const next = [...config.cultural.traditions];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setConfig({
                      ...config,
                      cultural: { ...config.cultural, traditions: next },
                    });
                  }}
                />

                <Input
                  label="Auto-match keywords (comma separated)"
                  value={(tr.keywords || []).join(", ")}
                  onChange={(e) => {
                    const next = [...config.cultural.traditions];
                    next[idx] = {
                      ...next[idx],
                      keywords: e.target.value
                        .split(",")
                        .map((k) => k.trim().toLowerCase())
                        .filter(Boolean),
                    };
                    setConfig({
                      ...config,
                      cultural: { ...config.cultural, traditions: next },
                    });
                  }}
                />
              </div>
            ))}
          </div>

          <Button type="submit" variant="accent" loading={saving}>
            Save Cultural settings
          </Button>
        </form>
      )}

      {tab === "theme" && (
        <form
          onSubmit={saveConfig}
          className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ["bg", "Page background"],
                ["surface", "Card surface"],
                ["surfaceSubtle", "Subtle panel"],
                ["surfaceDark", "Dark contrast band"],
                ["ink", "Primary text ink"],
                ["inkMuted", "Secondary text ink"],
                ["border", "Hairline border"],
                ["accent", "Primary accent"],
                ["accentHover", "Accent hover"],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {label}
                  </div>
                  <div className="text-xs font-mono text-[var(--ink-muted)]">
                    {config.theme[key]}
                  </div>
                </div>
                <input
                  type="color"
                  aria-label={label}
                  value={config.theme[key]}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      theme: { ...config.theme, [key]: e.target.value },
                    })
                  }
                  className="w-10 h-10 rounded border border-[var(--border-strong)] cursor-pointer bg-white p-0.5"
                />
              </div>
            ))}
          </div>

          <Button type="submit" variant="accent" loading={saving}>
            Apply site theme colors
          </Button>
        </form>
      )}

      {tab === "integrations" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={saveR2}
            className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Cloudflare R2 credentials (DB encrypted)
              </h2>
              <Badge tone={r2Status?.configured ? "ok" : "neutral"}>
                {r2Status?.configured ? "R2 Active" : "Local Fallback"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Stored with AES-256-GCM encryption in SQLite. Existing masked keys remain preserved unless replaced.
            </p>

            <Input
              label="Account ID"
              required
              value={r2AccountId}
              onChange={(e) => setR2AccountId(e.target.value)}
              className="font-mono"
            />
            <Input
              label="Access Key ID"
              required
              value={r2AccessKeyId}
              onChange={(e) => setR2AccessKeyId(e.target.value)}
              className="font-mono"
            />
            <Input
              label="Secret Access Key"
              type="password"
              required
              value={r2SecretAccessKey}
              onChange={(e) => setR2SecretAccessKey(e.target.value)}
              className="font-mono"
            />
            <Input
              label="Bucket name"
              required
              value={r2BucketName}
              onChange={(e) => setR2BucketName(e.target.value)}
            />
            <Input
              label="Public CDN / R2 URL"
              type="url"
              required
              value={r2PublicUrl}
              onChange={(e) => setR2PublicUrl(e.target.value)}
              placeholder="https://cdn.ams3dprinting.com"
            />

            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" variant="accent" loading={saving}>
                Save R2 credentials
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={testingR2}
                onClick={() => void testR2()}
              >
                Test connection
              </Button>
            </div>
          </form>

          <div className="lg:col-span-5 flex flex-col gap-6">
            <form
              onSubmit={saveMapsKey}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  CARTO Basemaps API Key
                </h2>
                <Badge tone={mapsConfigured ? "ok" : "neutral"}>
                  {mapsConfigured ? "Authenticated" : "Default"}
                </Badge>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Stored encrypted in SQLite and proxied server-side via <code>/api/maps/tiles</code> so your key stays private.
              </p>
              <Input
                label="CARTO API Key"
                type="password"
                value={mapsApiKey}
                onChange={(e) => setMapsApiKey(e.target.value)}
                placeholder="cb1_…"
                className="font-mono"
              />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="accent" loading={saving}>
                  Save Maps Key
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  loading={testingMaps}
                  onClick={() => void testMaps()}
                >
                  Test tile fetch
                </Button>
              </div>
            </form>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Redis 50MB cache
                </h2>
                <Badge tone={redisStats?.mode === "redis" ? "ok" : "info"}>
                  {redisStats?.mode === "redis" ? "Redis" : "Fallback LRU"}
                </Badge>
              </div>

              {redisStats && (
                <div className="text-xs font-mono text-[var(--ink-muted)] space-y-1">
                  <div>
                    Used: {redisStats.usedMemoryHuman} / {redisStats.maxMemoryHuman}
                  </div>
                  <div>Cached keys: {redisStats.keyCount}</div>
                </div>
              )}

              <HoldConfirmButton
                label="Hold to flush cache"
                onConfirm={flushRedis}
              />
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Meta, Instagram &amp; Ads API
                </h2>
                <Badge tone="accent">v21.0</Badge>
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Configure encrypted Meta Graph API credentials, publish Instagram posts with automatic product URL tagging, reply to comments, push your Commerce Catalog, manage Meta Ads, and enable Pixel + Conversions API.
              </p>
              <Link href="/admin/meta" className="inline-block">
                <Button type="button" variant="primary" size="sm">
                  Open Meta &amp; Instagram Hub &rarr;
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={saveConfig}
            className="lg:col-span-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
          >
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Global SEO &amp; OpenGraph
            </h2>
            <Input
              label="Canonical Site URL"
              value={config.seo.siteUrl}
              onChange={(e) =>
                setConfig({
                  ...config,
                  seo: { ...config.seo, siteUrl: e.target.value },
                })
              }
            />
            <Input
              label="Default Meta Title"
              value={config.seo.metaTitle}
              onChange={(e) =>
                setConfig({
                  ...config,
                  seo: { ...config.seo, metaTitle: e.target.value },
                })
              }
            />
            <Textarea
              label="Default Meta Description"
              rows={2}
              value={config.seo.metaDescription}
              onChange={(e) =>
                setConfig({
                  ...config,
                  seo: { ...config.seo, metaDescription: e.target.value },
                })
              }
            />
            <Input
              label="Keywords"
              value={config.seo.keywords}
              onChange={(e) =>
                setConfig({
                  ...config,
                  seo: { ...config.seo, keywords: e.target.value },
                })
              }
            />
            <Button type="submit" variant="accent" loading={saving}>
              Save SEO settings
            </Button>
          </form>

          <div className="lg:col-span-6 space-y-5">
            <form
              onSubmit={createUser}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
            >
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Add admin user
              </h2>
              <Input
                label="Name"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
              />
              <Input
                label="Email"
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Password"
                  type="password"
                  required
                  minLength={8}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                />
                <Select
                  label="Role"
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as "admin" | "super_admin")
                  }
                >
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </Select>
              </div>
              <Button type="submit" variant="primary" fullWidth>
                Create admin account
              </Button>
            </form>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-[var(--ink)]">
                      {u.name}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {u.email} · {u.role}
                    </div>
                  </div>
                  <HoldConfirmButton
                    label="Remove"
                    onConfirm={async () => {
                      const res = await fetch(`/api/admin/users/${u.id}`, {
                        method: "DELETE",
                      });
                      if (!res.ok) {
                        const d = await res.json();
                        sileo.error({ title: d.error || "Cannot remove user" });
                        return;
                      }
                      await loadAll();
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
