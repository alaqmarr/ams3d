import crypto from "crypto";
import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { filamentColors } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";

const colorSchema = z.object({
  name: z.string().trim().min(2).max(80),
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  materialType: z.string().trim().min(1).max(40).default("PLA+"),
  finish: z.enum(["matte", "silk", "glossy", "metallic"]).default("matte"),
  surchargePaise: z.number().int().min(0).default(0),
  inStock: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const db = getDb();
  const rows = db
    .select()
    .from(filamentColors)
    .orderBy(asc(filamentColors.sortOrder), asc(filamentColors.name))
    .all();
  return NextResponse.json({ colors: rows });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const parsed = colorSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filament color" }, { status: 400 });
  }
  const db = getDb();
  const id = crypto.randomUUID();
  db.insert(filamentColors)
    .values({
      id,
      ...parsed.data,
      createdAt: new Date(),
    })
    .run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
