import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { shippingMethods } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";

const methodSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40),
  description: z.string().trim().max(300).default(""),
  ratePaise: z.number().int().min(0).default(0),
  freeAbovePaise: z.number().int().min(0).nullable().optional(),
  minDays: z.number().int().min(0).max(60).default(2),
  maxDays: z.number().int().min(0).max(60).default(5),
  isPickup: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const parsed = methodSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shipping method" }, { status: 400 });
  }
  const db = getDb();
  db.update(shippingMethods)
    .set({
      ...parsed.data,
      code: slugify(parsed.data.code),
      freeAbovePaise: parsed.data.freeAbovePaise ?? null,
    })
    .where(eq(shippingMethods.id, id))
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
  db.delete(shippingMethods).where(eq(shippingMethods.id, id)).run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}
