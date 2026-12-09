import React from "react";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, filamentColors } from "@/db/schema";
import { ProductEditorClient } from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const db = getDb();
  const cats = db
    .select()
    .from(categories)
    .orderBy(asc(categories.sortOrder))
    .all();
  const colors = db
    .select()
    .from(filamentColors)
    .orderBy(asc(filamentColors.sortOrder))
    .all();

  return (
    <ProductEditorClient
      initialProduct={null}
      categories={cats}
      colors={colors}
    />
  );
}
