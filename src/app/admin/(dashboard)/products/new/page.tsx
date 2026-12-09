import React from "react";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, filamentColors } from "@/db/schema";
import { getSiteConfig } from "@/lib/settings";
import { ProductEditorClient } from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const db = getDb();
  const [cats, colors, config] = await Promise.all([
    Promise.resolve(
      db.select().from(categories).orderBy(asc(categories.sortOrder)).all()
    ),
    Promise.resolve(
      db.select().from(filamentColors).orderBy(asc(filamentColors.sortOrder)).all()
    ),
    getSiteConfig(),
  ]);

  return (
    <ProductEditorClient
      initialProduct={null}
      categories={cats}
      colors={colors}
      culturalTraditions={config.cultural.traditions}
    />
  );
}
