"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Button } from "@/components/ui/Button";
import { Input, Switch, Textarea } from "@/components/ui/Fields";
import { Badge } from "@/components/ui/Primitives";
import { IconPlus } from "@/components/ui/Icons";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export default function AdminCategoriesPage() {
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      setRows(data.categories || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let activeFlag = true;
    fetch("/api/admin/categories")
      .then((res) => res.json())
      .then((data) => {
        if (activeFlag) setRows(data.categories || []);
      })
      .finally(() => {
        if (activeFlag) setLoading(false);
      });
    return () => {
      activeFlag = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setSortOrder("0");
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            slug: slug || undefined,
            description,
            sortOrder: Number(sortOrder) || 0,
            active,
          }),
        }
      );
      if (!res.ok) {
        sileo.error({ title: "Failed to save category" });
        return;
      }
      sileo.success({
        title: editingId ? "Category updated" : "Category created",
      });
      resetForm();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      sileo.success({ title: "Category deleted" });
      await load();
    }
  };

  const runBulk = async (
    action: string,
    data?: Record<string, unknown>,
    targetIds = selectedIds,
    msg = "Categories updated"
  ) => {
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "categories",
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
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Categories ({rows.length})
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Organize storefront tabs or select multiple categories to show, hide, or delete them.
        </p>
      </div>

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        onBulkDelete={() =>
          runBulk("delete", undefined, selectedIds, "Selected categories deleted")
        }
      >
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            void runBulk("set_active", { active: true }, selectedIds, "Categories set visible")
          }
        >
          Show
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            void runBulk("set_active", { active: false }, selectedIds, "Categories hidden")
          }
        >
          Hide
        </Button>
      </BulkActionBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
        >
          <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
            {editingId ? "Edit category" : "Add category"}
          </h2>
          <Input
            label="Category name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Custom Nameplates"
          />
          <Input
            label="Slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="custom-nameplates"
            className="font-mono"
          />
          <Textarea
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input
            label="Sort order"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="font-mono"
          />
          <Switch
            checked={active}
            onChange={setActive}
            label="Visible in storefront"
          />
          <div className="flex gap-2">
            {editingId && (
              <Button type="button" variant="secondary" onClick={resetForm}>
                Cancel
              </Button>
            )}
            <Button type="submit" variant="accent" fullWidth loading={saving}>
              <IconPlus size={15} />
              <span>{editingId ? "Update category" : "Create category"}</span>
            </Button>
          </div>
        </form>

        <div className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-[var(--ink-muted)]">Loading...</div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-sm text-[var(--ink-muted)]">
              No categories yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              <div className="px-4 py-2.5 bg-[var(--bg)] flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() =>
                    setSelectedIds(allSelected ? [] : rows.map((r) => r.id))
                  }
                  aria-label="Select all categories"
                  className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
                <span>Select all categories</span>
              </div>

              {rows.map((cat) => (
                <div
                  key={cat.id}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                    selectedIds.includes(cat.id) ? "bg-[var(--accent-soft)]/30" : ""
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(cat.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(cat.id)
                            ? prev.filter((x) => x !== cat.id)
                            : [...prev, cat.id]
                        )
                      }
                      aria-label={`Select ${cat.name}`}
                      className="mt-1 w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--ink)]">
                          {cat.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void runBulk(
                              "set_active",
                              { active: !cat.active },
                              [cat.id],
                              cat.active ? "Category hidden" : "Category visible"
                            )
                          }
                          className="cursor-pointer"
                        >
                          <Badge tone={cat.active ? "ok" : "neutral"}>
                            {cat.active ? "Active" : "Hidden"}
                          </Badge>
                        </button>
                      </div>
                      <div className="text-xs font-mono text-[var(--ink-muted)] mt-0.5">
                        /{cat.slug}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingId(cat.id);
                        setName(cat.name);
                        setSlug(cat.slug);
                        setDescription(cat.description);
                        setSortOrder(String(cat.sortOrder));
                        setActive(cat.active);
                      }}
                    >
                      Edit
                    </Button>
                    <QuickDeleteButton
                      compact
                      onConfirm={() => handleDelete(cat.id)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
