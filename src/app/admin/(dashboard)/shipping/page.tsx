"use client";

import React, { useEffect, useMemo, useState } from "react";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Button } from "@/components/ui/Button";
import { Input, Switch, Textarea } from "@/components/ui/Fields";
import { PincodeChecker } from "@/components/ui/PincodeChecker";
import { Badge } from "@/components/ui/Primitives";
import { Tabs } from "@/components/ui/Tabs";
import { IconPlus, IconSearch } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

interface ShippingMethodRow {
  id: string;
  name: string;
  code: string;
  description: string;
  ratePaise: number;
  freeAbovePaise: number | null;
  minDays: number;
  maxDays: number;
  isPickup: boolean;
  active: boolean;
}

interface PincodeRuleRow {
  id: string;
  pattern: string;
  city: string;
  state: string;
  zone: string;
  extraFeePaise: number;
  etaDaysOverride: number | null;
  codAvailable: boolean;
  active: boolean;
}

export default function AdminShippingPage() {
  const [tab, setTab] = useState<"methods" | "pincodes">("methods");
  const [methods, setMethods] = useState<ShippingMethodRow[]>([]);
  const [pincodes, setPincodes] = useState<PincodeRuleRow[]>([]);
  const [selectedMethodIds, setSelectedMethodIds] = useState<string[]>([]);
  const [selectedPinIds, setSelectedPinIds] = useState<string[]>([]);
  const [pinSearch, setPinSearch] = useState("");
  const [bulkZone, setBulkZone] = useState("Metro Air");

  // Shipping Method Form
  const [mName, setMName] = useState("");
  const [mCode, setMCode] = useState("");
  const [mDesc, setMDesc] = useState("");
  const [mRateRupees, setMRateRupees] = useState("99");
  const [mFreeAboveRupees, setMFreeAboveRupees] = useState("1499");
  const [mMinDays, setMMinDays] = useState("3");
  const [mMaxDays, setMMaxDays] = useState("5");
  const [mPickup, setMPickup] = useState(false);

  // Pincode Form
  const [pPattern, setPPattern] = useState("");
  const [pCity, setPCity] = useState("");
  const [pState, setPState] = useState("");
  const [pZone, setPZone] = useState("Metro Air");
  const [pExtraRupees, setPExtraRupees] = useState("0");
  const [pEta, setPEta] = useState("3");
  const [pCod, setPCod] = useState(true);
  const [bulkPatterns, setBulkPatterns] = useState("");

  const loadAll = async () => {
    const [mRes, pRes] = await Promise.all([
      fetch("/api/admin/shipping/methods"),
      fetch("/api/admin/shipping/pincodes"),
    ]);
    const mData = await mRes.json();
    const pData = await pRes.json();
    setMethods(mData.methods || []);
    setPincodes(pData.pincodes || []);
  };

  useEffect(() => {
    let activeFlag = true;
    Promise.all([
      fetch("/api/admin/shipping/methods"),
      fetch("/api/admin/shipping/pincodes"),
    ])
      .then(async ([mRes, pRes]) => {
        if (!activeFlag) return;
        const mData = await mRes.json();
        const pData = await pRes.json();
        setMethods(mData.methods || []);
        setPincodes(pData.pincodes || []);
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    if (!q) return pincodes;
    return pincodes.filter(
      (p) =>
        p.pattern.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.state.toLowerCase().includes(q) ||
        p.zone.toLowerCase().includes(q)
    );
  }, [pincodes, pinSearch]);

  const createMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/shipping/methods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: mName,
        code: mCode,
        description: mDesc,
        ratePaise: Math.round((Number(mRateRupees) || 0) * 100),
        freeAbovePaise: mFreeAboveRupees
          ? Math.round(Number(mFreeAboveRupees) * 100)
          : null,
        minDays: Number(mMinDays) || 3,
        maxDays: Number(mMaxDays) || 5,
        isPickup: mPickup,
        active: true,
        sortOrder: methods.length + 1,
      }),
    });
    if (!res.ok) {
      sileo.error({ title: "Failed to add shipping method" });
      return;
    }
    sileo.success({ title: "Shipping method added" });
    setMName("");
    setMCode("");
    setMDesc("");
    await loadAll();
  };

  const createPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/shipping/pincodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pattern: pPattern,
        city: pCity,
        state: pState,
        zone: pZone,
        extraFeePaise: Math.round((Number(pExtraRupees) || 0) * 100),
        etaDaysOverride: pEta ? Number(pEta) : null,
        codAvailable: pCod,
        active: true,
      }),
    });
    if (!res.ok) {
      sileo.error({ title: "Failed to save PIN code rule" });
      return;
    }
    sileo.success({ title: "PIN code rule saved" });
    setPPattern("");
    setPCity("");
    setPState("");
    await loadAll();
  };

  const handleBulkImport = async () => {
    const patterns = bulkPatterns
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (patterns.length === 0) return;
    const res = await fetch("/api/admin/shipping/pincodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rules: patterns.map((pattern) => ({
          pattern,
          zone: pZone,
          codAvailable: pCod,
          active: true,
        })),
      }),
    });
    if (res.ok) {
      sileo.success({
        title: `Imported ${patterns.length} PIN code rules`,
      });
      setBulkPatterns("");
      await loadAll();
    }
  };

  const runBulkMethods = async (
    action: string,
    data?: Record<string, unknown>,
    ids = selectedMethodIds,
    msg = "Shipping methods updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "shipping_methods", ids, action, data }),
    });
    if (!res.ok) {
      sileo.error({ title: "Bulk action failed" });
      return;
    }
    sileo.success({ title: msg });
    if (action === "delete") setSelectedMethodIds([]);
    await loadAll();
  };

  const runBulkPins = async (
    action: string,
    data?: Record<string, unknown>,
    ids = selectedPinIds,
    msg = "PIN rules updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "pincodes", ids, action, data }),
    });
    if (!res.ok) {
      sileo.error({ title: "Bulk action failed" });
      return;
    }
    sileo.success({ title: msg });
    if (action === "delete") setSelectedPinIds([]);
    await loadAll();
  };

  const allMethodsSelected =
    methods.length > 0 &&
    methods.every((m) => selectedMethodIds.includes(m.id));
  const allPinsSelected =
    filteredPins.length > 0 &&
    filteredPins.every((p) => selectedPinIds.includes(p.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Shipping &amp; PIN codes
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Control courier rates, free-shipping thresholds, studio pickup, and PIN code coverage.
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "methods", label: "Shipping Methods", badge: methods.length },
            { id: "pincodes", label: "PIN Code Rules", badge: pincodes.length },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as "methods" | "pincodes")}
        />
      </div>

      {tab === "methods" ? (
        <div className="space-y-6">
          <BulkActionBar
            count={selectedMethodIds.length}
            onClear={() => setSelectedMethodIds([])}
            onBulkDelete={() =>
              runBulkMethods("delete", undefined, selectedMethodIds, "Selected methods deleted")
            }
          >
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulkMethods("set_active", { active: true }, selectedMethodIds, "Enabled shipping methods")
              }
            >
              Enable
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulkMethods("set_active", { active: false }, selectedMethodIds, "Disabled shipping methods")
              }
            >
              Disable
            </Button>
          </BulkActionBar>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={createMethod}
              className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
            >
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Add shipping method
              </h2>
              <Input
                label="Method name"
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder="Express Air Courier"
              />
              <Input
                label="Code"
                required
                value={mCode}
                onChange={(e) => setMCode(e.target.value)}
                placeholder="express-air"
                className="font-mono"
              />
              <Input
                label="Description"
                value={mDesc}
                onChange={(e) => setMDesc(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Rate (INR)"
                  type="number"
                  value={mRateRupees}
                  onChange={(e) => setMRateRupees(e.target.value)}
                  className="font-mono"
                />
                <Input
                  label="Free above (INR)"
                  type="number"
                  value={mFreeAboveRupees}
                  onChange={(e) => setMFreeAboveRupees(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Min days"
                  type="number"
                  value={mMinDays}
                  onChange={(e) => setMMinDays(e.target.value)}
                />
                <Input
                  label="Max days"
                  type="number"
                  value={mMaxDays}
                  onChange={(e) => setMMaxDays(e.target.value)}
                />
              </div>
              <Switch
                checked={mPickup}
                onChange={setMPickup}
                label="Studio pickup (no street address needed)"
              />
              <Button type="submit" variant="accent" fullWidth>
                <IconPlus size={15} />
                <span>Save shipping method</span>
              </Button>
            </form>

            <div className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--bg)] flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                <input
                  type="checkbox"
                  checked={allMethodsSelected}
                  onChange={() =>
                    setSelectedMethodIds(
                      allMethodsSelected ? [] : methods.map((m) => m.id)
                    )
                  }
                  aria-label="Select all shipping methods"
                  className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
                <span>Select all methods</span>
              </div>
              {methods.map((m) => (
                <div
                  key={m.id}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                    selectedMethodIds.includes(m.id) ? "bg-[var(--accent-soft)]/30" : ""
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedMethodIds.includes(m.id)}
                      onChange={() =>
                        setSelectedMethodIds((prev) =>
                          prev.includes(m.id)
                            ? prev.filter((x) => x !== m.id)
                            : [...prev, m.id]
                        )
                      }
                      aria-label={`Select ${m.name}`}
                      className="mt-1 w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--ink)]">
                          {m.name}
                        </span>
                        <Badge tone={m.isPickup ? "info" : "neutral"}>
                          {m.code}
                        </Badge>
                        <button
                          type="button"
                          onClick={() =>
                            void runBulkMethods(
                              "set_active",
                              { active: !m.active },
                              [m.id],
                              m.active ? "Method disabled" : "Method enabled"
                            )
                          }
                          className="cursor-pointer"
                        >
                          <Badge tone={m.active ? "ok" : "warn"}>
                            {m.active ? "Active" : "Off"}
                          </Badge>
                        </button>
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {formatMoney(m.ratePaise)} · {m.minDays} to {m.maxDays} days
                        {m.freeAbovePaise
                          ? ` · Free above ${formatMoney(m.freeAbovePaise)}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  <QuickDeleteButton
                    compact
                    onConfirm={async () => {
                      await fetch(`/api/admin/shipping/methods/${m.id}`, {
                        method: "DELETE",
                      });
                      setSelectedMethodIds((prev) => prev.filter((x) => x !== m.id));
                      sileo.success({ title: "Shipping method deleted" });
                      await loadAll();
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <BulkActionBar
            count={selectedPinIds.length}
            onClear={() => setSelectedPinIds([])}
            onBulkDelete={() =>
              runBulkPins("delete", undefined, selectedPinIds, "Selected PIN rules deleted")
            }
          >
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulkPins("set_cod", { codAvailable: true }, selectedPinIds, "Enabled COD")
              }
            >
              Allow COD
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                void runBulkPins("set_cod", { codAvailable: false }, selectedPinIds, "Disabled COD")
              }
            >
              No COD
            </Button>
            <div className="inline-flex items-center gap-1.5">
              <input
                type="text"
                value={bulkZone}
                onChange={(e) => setBulkZone(e.target.value)}
                aria-label="Bulk shipping zone"
                className="w-28 min-h-[34px] px-2 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  void runBulkPins("set_zone", { zone: bulkZone }, selectedPinIds, "Updated zone")
                }
              >
                Set zone
              </Button>
            </div>
          </BulkActionBar>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 flex flex-col gap-5">
              <form
                onSubmit={createPincode}
                className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
              >
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Add PIN code rule
                </h2>
                <Input
                  label="PIN pattern (exact, prefix*, or *)"
                  required
                  value={pPattern}
                  onChange={(e) => setPPattern(e.target.value)}
                  placeholder="560001 or 560* or *"
                  className="font-mono"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="City"
                    value={pCity}
                    onChange={(e) => setPCity(e.target.value)}
                  />
                  <Input
                    label="State"
                    value={pState}
                    onChange={(e) => setPState(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Zone"
                    value={pZone}
                    onChange={(e) => setPZone(e.target.value)}
                  />
                  <Input
                    label="Extra fee"
                    type="number"
                    value={pExtraRupees}
                    onChange={(e) => setPExtraRupees(e.target.value)}
                  />
                  <Input
                    label="ETA days"
                    type="number"
                    value={pEta}
                    onChange={(e) => setPEta(e.target.value)}
                  />
                </div>
                <Switch
                  checked={pCod}
                  onChange={setPCod}
                  label="Allow Cash on Delivery"
                />
                <Button type="submit" variant="accent" fullWidth>
                  Add PIN rule
                </Button>
              </form>

              <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                  Bulk paste PIN codes
                </h3>
                <Textarea
                  rows={3}
                  value={bulkPatterns}
                  onChange={(e) => setBulkPatterns(e.target.value)}
                  placeholder="560001, 560002, 560034, 400*"
                  className="font-mono text-sm"
                />
                <Button type="button" variant="secondary" onClick={handleBulkImport}>
                  Import rules
                </Button>
              </div>

              <PincodeChecker />
            </div>

            <div className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
              <div className="p-3.5 bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-xs text-[var(--ink-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allPinsSelected}
                    onChange={() =>
                      setSelectedPinIds(
                        allPinsSelected ? [] : filteredPins.map((p) => p.id)
                      )
                    }
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                  <span>Select all ({filteredPins.length})</span>
                </label>

                <div className="relative w-56">
                  <input
                    type="search"
                    value={pinSearch}
                    onChange={(e) => setPinSearch(e.target.value)}
                    placeholder="Filter PIN, city, zone..."
                    aria-label="Filter PIN rules"
                    className="w-full min-h-[36px] pl-8 pr-2.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs"
                  />
                  <IconSearch
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
                  />
                </div>
              </div>

              {filteredPins.map((p) => (
                <div
                  key={p.id}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                    selectedPinIds.includes(p.id) ? "bg-[var(--accent-soft)]/30" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedPinIds.includes(p.id)}
                      onChange={() =>
                        setSelectedPinIds((prev) =>
                          prev.includes(p.id)
                            ? prev.filter((x) => x !== p.id)
                            : [...prev, p.id]
                        )
                      }
                      aria-label={`Select PIN ${p.pattern}`}
                      className="mt-1 w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-[var(--ink)]">
                          {p.pattern}
                        </span>
                        <Badge tone="neutral">{p.zone}</Badge>
                        <button
                          type="button"
                          onClick={() =>
                            void runBulkPins(
                              "set_cod",
                              { codAvailable: !p.codAvailable },
                              [p.id],
                              p.codAvailable ? "COD disabled" : "COD enabled"
                            )
                          }
                          className="cursor-pointer"
                        >
                          <Badge tone={p.codAvailable ? "ok" : "warn"}>
                            {p.codAvailable ? "COD" : "Prepaid only"}
                          </Badge>
                        </button>
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {[p.city, p.state].filter(Boolean).join(", ") || "Auto-lookup"} ·{" "}
                        {p.extraFeePaise > 0
                          ? `+${formatMoney(p.extraFeePaise)} surcharge`
                          : "Standard rate"}
                      </div>
                    </div>
                  </div>
                  <QuickDeleteButton
                    compact
                    onConfirm={async () => {
                      await fetch(`/api/admin/shipping/pincodes/${p.id}`, {
                        method: "DELETE",
                      });
                      setSelectedPinIds((prev) => prev.filter((x) => x !== p.id));
                      sileo.success({ title: "PIN rule deleted" });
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
