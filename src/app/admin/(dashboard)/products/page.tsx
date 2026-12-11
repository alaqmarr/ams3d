import React from "react";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  productCustomOptions,
  products,
  productVariants,
} from "@/db/schema";
import { getSiteConfig } from "@/lib/settings";
import {
  ProductsManagerClient,
  type AdminProductRow,
} from "@/components/admin/ProductsManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const db = getDb();
  const [config, rows, cats, vars, opts] = await Promise.all([
    getSiteConfig(),
    Promise.resolve(
      db.select().from(products).orderBy(desc(products.createdAt)).all()
    ),
    Promise.resolve(
      db.select().from(categories).orderBy(asc(categories.sortOrder)).all()
    ),
    Promise.resolve(db.select().from(productVariants).all()),
    Promise.resolve(db.select().from(productCustomOptions).all()),
  ]);

  const catMap = new Map(cats.map((c) => [c.id, c.name]));
  const variantCountMap = new Map<string, number>();
  for (const v of vars) {
    variantCountMap.set(v.productId, (variantCountMap.get(v.productId) || 0) + 1);
  }
  const optionCountMap = new Map<string, number>();
  for (const o of opts) {
    optionCountMap.set(o.productId, (optionCountMap.get(o.productId) || 0) + 1);
  }

  const initialProducts: AdminProductRow[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    categoryId: p.categoryId,
    categoryName: p.categoryId ? catMap.get(p.categoryId) || "Uncategorized" : "Uncategorized",
    basePricePaise: p.basePricePaise,
    active: Boolean(p.active),
    isCultural: Boolean(p.isCultural),
    show3dPreview: Boolean(p.show3dPreview),
    featured: Boolean(p.featured),
    variantCount: variantCountMap.get(p.id) || 0,
    optionCount: optionCountMap.get(p.id) || 0,
  }));

  return (
    <ProductsManagerClient
      initialProducts={initialProducts}
      categories={cats.map((c) => ({ id: c.id, name: c.name }))}
      currencySymbol={config.brand.currencySymbol}
    />
  );
}
