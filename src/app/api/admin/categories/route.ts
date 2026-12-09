import crypto from "crypto";
import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).default(""),
  imageUrl: z.string().trim().max(500).default(""),
  sortOrder: z.number().int().default(0),
  active: z.boolean().default(true),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const db = getDb();
  const rows = db
    .select()
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
  return NextResponse.json({ categories: rows });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const body = await req.json();
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category data" }, { status: 400 });
  }

  const db = getDb();
  const id = crypto.randomUUID();
  let slug = slugify(parsed.data.slug || parsed.data.name) || id.slice(0, 8);
  const existing = db.select().from(categories).where(eq(categories.slug, slug)).get();
  if (existing) slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;

  db.insert(categories)
    .values({
      id,
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl,
      sortOrder: parsed.data.sortOrder,
      active: parsed.data.active,
      createdAt: new Date(),
    })
    .run();

  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
