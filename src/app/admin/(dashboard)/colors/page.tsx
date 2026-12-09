"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { HoldConfirmButton } from "@/components/ui/HoldConfirmButton";
import { Input, Select, Switch } from "@/components/ui/Fields";
import { Badge } from "@/components/ui/Primitives";
import { IconPlus } from "@/components/ui/Icons";

interface FilamentRow {
  id: string;
  name: string;
  hex: string;
  materialType: string;
  finish: "matte" | "silk" | "glossy" | "metallic";
  surchargePaise: number;
  inStock: boolean;
  sortOrder: number;
}

export default function AdminColorsPage() {
  const [rows, setRows] = useState<FilamentRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [hex, setHex] = useState("#D94E1F");
  const [materialType, setMaterialType] = useState("PLA+");
  const [finish, setFinish] = useState<FilamentRow["finish"]>("matte");
  const [surchargeRupees, setSurchargeRupees] = useState("0");
  const [inStock, setInStock] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetch("/api/admin/colors");
    const data = await res.json();
    setRows(data.colors || []);
  };

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/admin/colors")
      .then((res) => res.json())
      .then((data) => {
        if (activeFlag) setRows(data.colors || []);
      })
      .catch(() => {});
    return () => {
      activeFlag = false;
    };
  }, []);

  const reset = () => {
    setEditingId(null);
    setName("");
    setHex("#D94E1F");
    setMaterialType("PLA+");
    setFinish("matte");
    setSurchargeRupees("0");
    setInStock(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/admin/colors/${editingId}` : "/api/admin/colors",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            hex,
            materialType,
            finish,
            surchargePaise: Math.round((Number(surchargeRupees) || 0) * 100),
            inStock,
            sortOrder: rows.length + 1,
          }),
        }
      );
      if (!res.ok) {
        sileo.error({ title: "Failed to save filament color" });
        return;
      }
      sileo.success({
        title: editingId ? "Filament color updated" : "Filament color added",
      });
      reset();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/colors/${id}`, { method: "DELETE" });
    if (res.ok) {
      sileo.success({ title: "Filament color removed" });
      await load();
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          AMS filament spools &amp; colors
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Every color, finish, and spool stock state here updates the live 3D customizer and storefront swatches immediately.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
        >
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            {editingId ? "Edit filament" : "Add filament color"}
          </h2>

          <Input
            label="Filament color name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Silk Champagne Gold"
          />

          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                label="Hex color"
                required
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                className="font-mono"
              />
            </div>
            <input
              type="color"
              aria-label="Pick color swatch"
              value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#D94E1F"}
              onChange={(e) => setHex(e.target.value)}
              className="w-12 h-11 rounded-[var(--radius-md)] border border-[var(--border-strong)] p-1 bg-[var(--surface)] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Material"
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
              placeholder="PLA+ / PETG"
            />
            <Select
              label="Surface finish"
              value={finish}
              onChange={(e) => setFinish(e.target.value as FilamentRow["finish"])}
            >
              <option value="matte">Matte</option>
              <option value="silk">Silk</option>
              <option value="glossy">Glossy</option>
              <option value="metallic">Metallic</option>
            </Select>
          </div>

          <Input
            label="Color surcharge (INR)"
            type="number"
            value={surchargeRupees}
            onChange={(e) => setSurchargeRupees(e.target.value)}
            className="font-mono"
          />

          <Switch
            checked={inStock}
            onChange={setInStock}
            label="Spool in stock"
          />

          <div className="flex gap-2">
            {editingId && (
              <Button type="button" variant="secondary" onClick={reset}>
                Cancel
              </Button>
            )}
            <Button type="submit" variant="accent" fullWidth loading={saving}>
              <IconPlus size={15} />
              <span>{editingId ? "Save filament" : "Add filament"}</span>
            </Button>
          </div>
        </form>

        <div className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {rows.map((c) => (
            <div
              key={c.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-[var(--radius-sm)] border border-black/15 shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--ink)]">
                      {c.name}
                    </span>
                    <Badge tone={c.inStock ? "ok" : "warn"}>
                      {c.inStock ? "In stock" : "Out"}
                    </Badge>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] font-mono">
                    {c.hex.toUpperCase()} · {c.materialType} · {c.finish}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingId(c.id);
                    setName(c.name);
                    setHex(c.hex);
                    setMaterialType(c.materialType);
                    setFinish(c.finish);
                    setSurchargeRupees(String(c.surchargePaise / 100));
                    setInStock(c.inStock);
                  }}
                >
                  Edit
                </Button>
                <HoldConfirmButton
                  label="Delete"
                  onConfirm={() => handleDelete(c.id)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
