import { eq } from "drizzle-orm";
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

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const parsed = colorSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filament color" }, { status: 400 });
  }
  const db = getDb();
  db.update(filamentColors).set(parsed.data).where(eq(filamentColors.id, id)).run();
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
  db.delete(filamentColors).where(eq(filamentColors.id, id)).run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}
