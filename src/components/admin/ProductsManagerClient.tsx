"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Primitives";
import { IconPlus, IconSearch } from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string | null;
  categoryName: string;
  basePricePaise: number;
  active: boolean;
  isCultural: boolean;
  show3dPreview: boolean;
  featured: boolean;
  variantCount: number;
  optionCount: number;
}

export function ProductsManagerClient({
  initialProducts,
  categories,
  currencySymbol,
}: {
  initialProducts: AdminProductRow[];
  categories: Array<{ id: string; name: string }>;
  currencySymbol: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<AdminProductRow[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "draft" | "cultural"
  >("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Bulk modify state
  const [bulkCategoryId, setBulkCategoryId] = useState(
    categories[0]?.id || ""
  );
  const [priceMode, setPriceMode] = useState<"percent" | "set_rupees">(
    "percent"
  );
  const [priceValue, setPriceValue] = useState("0");
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const res = await fetch("/api/admin/products");
    if (!res.ok) return;
    const data = await res.json();
    const mapped: AdminProductRow[] = (data.products || []).map(
      (p: AdminProductRow) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        categoryId: p.categoryId,
        categoryName: p.categoryName,
        basePricePaise: p.basePricePaise,
        active: Boolean(p.active),
        isCultural: Boolean(p.isCultural),
        show3dPreview: Boolean(p.show3dPreview),
        featured: Boolean(p.featured),
        variantCount: p.variantCount || 0,
        optionCount: p.optionCount || 0,
      })
    );
    setRows(mapped);
    router.refresh();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((p) => {
      if (categoryFilter === "__none__" && p.categoryId) return false;
      if (
        categoryFilter &&
        categoryFilter !== "__none__" &&
        p.categoryId !== categoryFilter
      ) {
        return false;
      }
      if (statusFilter === "active" && !p.active) return false;
      if (statusFilter === "draft" && p.active) return false;
      if (statusFilter === "cultural" && !p.isCultural) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.slug.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, search, categoryFilter, statusFilter]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filtered.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...filtered.map((r) => r.id)]),
      ]);
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const runBulk = async (
    action: string,
    data?: Record<string, unknown>,
    targetIds = selectedIds,
    successMsg = "Products updated"
  ) => {
    if (targetIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "products",
          ids: targetIds,
          action,
          data,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        sileo.error({ title: json.error || "Update failed" });
        return;
      }
      sileo.success({ title: successMsg });
      if (action === "delete") {
        setSelectedIds((prev) => prev.filter((id) => !targetIds.includes(id)));
      }
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const deleteSingle = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (!res.ok) {
      sileo.error({ title: "Could not delete product" });
      return;
    }
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    sileo.success({ title: "Product deleted" });
    await reload();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Products ({rows.length})
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Click status pills to toggle quickly, or select multiple rows for bulk changes.
          </p>
        </div>
        <Link href="/admin/products/new">
          <Button variant="accent">
            <IconPlus size={16} />
            <span>Add product</span>
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU, or slug..."
            aria-label="Search products"
            className="w-full min-h-[40px] pl-9 pr-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)]"
          />
          <IconSearch
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)]"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__none__">Uncategorized</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as typeof statusFilter)
          }
          aria-label="Filter by status"
          className="min-h-[40px] px-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)]"
        >
          <option value="all">All statuses</option>
          <option value="active">Active only</option>
          <option value="draft">Drafts only</option>
          <option value="cultural">Cultural only</option>
        </select>
      </div>

      {/* Bulk Toolbar */}
      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onBulkDelete={() =>
          runBulk("delete", undefined, selectedIds, "Selected products deleted")
        }
      >
        <div className="inline-flex items-center gap-1.5">
          <select
            value={bulkCategoryId}
            onChange={(e) => setBulkCategoryId(e.target.value)}
            aria-label="Bulk assign category"
            className="min-h-[34px] px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs text-[var(--ink)]"
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void runBulk(
                "set_category",
                { categoryId: bulkCategoryId || null },
                selectedIds,
                "Category updated for selected products"
              )
            }
          >
            Set category
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void runBulk("set_active", { active: true }, selectedIds, "Published selected products")
          }
        >
          Publish
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void runBulk("set_active", { active: false }, selectedIds, "Moved selected products to draft")
          }
        >
          Draft
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void runBulk("set_cultural", { isCultural: true }, selectedIds, "Added selected to Cultural tab")
          }
        >
          + Cultural
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void runBulk("set_3d_preview", { show3dPreview: false }, selectedIds, "Disabled 3D preview on selected")
          }
        >
          Photo-only
        </Button>

        <div className="inline-flex items-center gap-1.5">
          <select
            value={priceMode}
            onChange={(e) =>
              setPriceMode(e.target.value as "percent" | "set_rupees")
            }
            aria-label="Price change mode"
            className="min-h-[34px] px-2 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs"
          >
            <option value="percent">% Change</option>
            <option value="set_rupees">Set {currencySymbol}</option>
          </select>
          <input
            type="number"
            value={priceValue}
            onChange={(e) => setPriceValue(e.target.value)}
            aria-label="Price adjustment value"
            className="w-20 min-h-[34px] px-2 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg)] text-xs font-mono"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void runBulk(
                "adjust_price",
                priceMode === "percent"
                  ? { mode: "percent", value: Number(priceValue) || 0 }
                  : {
                      mode: "set_paise",
                      value: Math.round((Number(priceValue) || 0) * 100),
                    },
                selectedIds,
                "Updated pricing on selected products"
              )
            }
          >
            Apply price
          </Button>
        </div>
      </BulkActionBar>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink-muted)]">
              <th className="py-3 px-4 w-10">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  aria-label="Select all visible products"
                  className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
              </th>
              <th className="py-3 px-4 font-semibold">Product</th>
              <th className="py-3 px-4 font-semibold">Category</th>
              <th className="py-3 px-4 font-semibold">Base Price</th>
              <th className="py-3 px-4 font-semibold">Variants / Fields</th>
              <th className="py-3 px-4 font-semibold">Quick Toggles</th>
              <th className="py-3 px-4 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {filtered.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <tr
                  key={p.id}
                  className={checked ? "bg-[var(--accent-soft)]/30" : "hover:bg-[var(--bg)]/60"}
                >
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRow(p.id)}
                      aria-label={`Select ${p.name}`}
                      className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </td>
                  <td className="py-3.5 px-4">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {p.name}
                    </Link>
                    <div className="text-xs font-mono text-[var(--ink-muted)]">
                      {p.sku || p.slug}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--ink-muted)]">
                    {p.categoryName}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums font-medium">
                    {formatMoney(p.basePricePaise, currencySymbol)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--ink-muted)] tabular-nums">
                    {p.variantCount} variants, {p.optionCount} fields
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void runBulk(
                            "set_active",
                            { active: !p.active },
                            [p.id],
                            p.active ? "Moved to draft" : "Published product"
                          )
                        }
                        className="cursor-pointer"
                        title="Click to toggle Active / Draft"
                      >
                        <Badge tone={p.active ? "ok" : "neutral"}>
                          {p.active ? "Active" : "Draft"}
                        </Badge>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runBulk(
                            "set_cultural",
                            { isCultural: !p.isCultural },
                            [p.id],
                            p.isCultural ? "Removed from Cultural" : "Added to Cultural"
                          )
                        }
                        className="cursor-pointer"
                        title="Click to toggle Cultural tab"
                      >
                        <Badge tone={p.isCultural ? "accent" : "neutral"}>
                          {p.isCultural ? "Cultural" : "Standard"}
                        </Badge>
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)]"
                      >
                        Edit
                      </Link>
                      <QuickDeleteButton
                        compact
                        onConfirm={() => deleteSingle(p.id)}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden flex flex-col gap-3">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p.id)}
                  onChange={() => toggleRow(p.id)}
                  className="mt-1 w-4 h-4 accent-[var(--accent)]"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[var(--ink)] truncate">
                    {p.name}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {formatMoney(p.basePricePaise, currencySymbol)} ·{" "}
                    {p.active ? "Active" : "Draft"}
                  </div>
                </div>
              </label>
              <Link
                href={`/admin/products/${p.id}`}
                className="text-xs font-semibold text-[var(--accent)] shrink-0"
              >
                Edit
              </Link>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
              <span className="text-xs text-[var(--ink-muted)]">{p.categoryName}</span>
              <QuickDeleteButton compact onConfirm={() => deleteSingle(p.id)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
