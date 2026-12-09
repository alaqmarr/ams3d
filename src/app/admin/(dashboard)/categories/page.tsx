"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { HoldConfirmButton } from "@/components/ui/HoldConfirmButton";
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
      sileo.success({ title: "Category deleted" });
      await load();
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
          Product categories
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Organize your 3D printed catalog across storefront tabs and SEO pages.
        </p>
      </div>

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

        <div className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {loading ? (
            <div className="p-6 text-sm text-[var(--ink-muted)]">Loading…</div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-sm text-[var(--ink-muted)]">
              No categories yet.
            </div>
          ) : (
            rows.map((cat) => (
              <div
                key={cat.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--ink)]">
                      {cat.name}
                    </span>
                    <Badge tone={cat.active ? "ok" : "neutral"}>
                      {cat.active ? "Active" : "Hidden"}
                    </Badge>
                  </div>
                  <div className="text-xs font-mono text-[var(--ink-muted)] mt-0.5">
                    /{cat.slug}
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
                  <HoldConfirmButton
                    label="Delete"
                    onConfirm={() => handleDelete(cat.id)}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
