import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { serviceablePincodes } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";

const updateSchema = z.object({
  pattern: z.string().trim().min(1).max(20),
  city: z.string().trim().max(100).default(""),
  state: z.string().trim().max(100).default(""),
  zone: z.string().trim().min(1).max(80).default("National"),
  extraFeePaise: z.number().int().min(0).default(0),
  etaDaysOverride: z.number().int().min(1).max(60).nullable().optional(),
  codAvailable: z.boolean().default(true),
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
    return NextResponse.json({ error: "Invalid pin code rule" }, { status: 400 });
  }

  const db = getDb();
  db.update(serviceablePincodes)
    .set({
      ...parsed.data,
      etaDaysOverride: parsed.data.etaDaysOverride ?? null,
    })
    .where(eq(serviceablePincodes.id, id))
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
  db.delete(serviceablePincodes).where(eq(serviceablePincodes.id, id)).run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}
