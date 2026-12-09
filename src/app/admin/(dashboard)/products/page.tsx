import React from "react";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  productCustomOptions,
  products,
  productVariants,
} from "@/db/schema";
import { getSiteConfig } from "@/lib/settings";
import { formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { IconPlus } from "@/components/ui/Icons";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const db = getDb();
  const [config, rows, cats, vars, opts] = await Promise.all([
    getSiteConfig(),
    Promise.resolve(
      db.select().from(products).orderBy(desc(products.createdAt)).all()
    ),
    Promise.resolve(db.select().from(categories).all()),
    Promise.resolve(db.select().from(productVariants).all()),
    Promise.resolve(db.select().from(productCustomOptions).all()),
  ]);

  const catMap = new Map(cats.map((c) => [c.id, c.name]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Products &amp; customizers
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Configure base pricing, variants, filament palettes, and custom personalization fields.
          </p>
        </div>
        <Link href="/admin/products/new">
          <Button variant="accent">
            <IconPlus size={16} />
            <span>Add product</span>
          </Button>
        </Link>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink-muted)]">
              <th className="py-3 px-4 font-semibold">Product</th>
              <th className="py-3 px-4 font-semibold">Category</th>
              <th className="py-3 px-4 font-semibold">Base Price</th>
              <th className="py-3 px-4 font-semibold">Variants / Fields</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((p) => {
              const vCount = vars.filter((v) => v.productId === p.id).length;
              const oCount = opts.filter((o) => o.productId === p.id).length;
              return (
                <tr key={p.id} className="hover:bg-[var(--bg)]/60">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[var(--ink)]">
                      {p.name}
                    </div>
                    <div className="text-xs font-mono text-[var(--ink-muted)]">
                      {p.sku || p.slug}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--ink-muted)]">
                    {p.categoryId ? catMap.get(p.categoryId) || "—" : "—"}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums font-medium">
                    {formatMoney(p.basePricePaise, config.brand.currencySymbol)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--ink-muted)] tabular-nums">
                    {vCount} variants · {oCount} custom fields
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={p.active ? "ok" : "neutral"}>
                        {p.active ? "Active" : "Draft"}
                      </Badge>
                      {p.isCultural && <Badge tone="accent">Cultural</Badge>}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="text-sm font-semibold text-[var(--accent)] hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden flex flex-col gap-3">
        {rows.map((p) => (
          <Link
            key={p.id}
            href={`/admin/products/${p.id}`}
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[var(--ink)] truncate">
                {p.name}
              </div>
              <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                {formatMoney(p.basePricePaise, config.brand.currencySymbol)} ·{" "}
                {p.active ? "Active" : "Draft"}
              </div>
            </div>
            <span className="text-xs font-semibold text-[var(--accent)] shrink-0">
              Edit
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
