import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).default(""),
  imageUrl: z.string().trim().max(500).default(""),
  sortOrder: z.number().int().default(0),
  active: z.boolean().default(true),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category data" }, { status: 400 });
  }

  const db = getDb();
  db.update(categories)
    .set({
      name: parsed.data.name,
      slug: slugify(parsed.data.slug || parsed.data.name),
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl,
      sortOrder: parsed.data.sortOrder,
      active: parsed.data.active,
    })
    .where(eq(categories.id, id))
    .run();

  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const db = getDb();
  db.delete(categories).where(eq(categories.id, id)).run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}
