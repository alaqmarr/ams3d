import React from "react";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, filamentColors } from "@/db/schema";
import { getProductById } from "@/lib/catalog";
import { getSiteConfig } from "@/lib/settings";
import { ProductEditorClient } from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();
  const [product, cats, colors, config] = await Promise.all([
    getProductById(id),
    Promise.resolve(
      db.select().from(categories).orderBy(asc(categories.sortOrder)).all()
    ),
    Promise.resolve(
      db
        .select()
        .from(filamentColors)
        .orderBy(asc(filamentColors.sortOrder))
        .all()
    ),
    getSiteConfig(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <ProductEditorClient
      initialProduct={product}
      categories={cats}
      colors={colors}
      culturalTraditions={config.cultural.traditions}
    />
  );
}
