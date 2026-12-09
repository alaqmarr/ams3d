import crypto from "crypto";
import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { shippingMethods } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";

const methodSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40).optional(),
  description: z.string().trim().max(300).default(""),
  ratePaise: z.number().int().min(0).default(0),
  freeAbovePaise: z.number().int().min(0).nullable().optional(),
  minDays: z.number().int().min(0).max(60).default(2),
  maxDays: z.number().int().min(0).max(60).default(5),
  isPickup: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const db = getDb();
  const rows = db
    .select()
    .from(shippingMethods)
    .orderBy(asc(shippingMethods.sortOrder))
    .all();
  return NextResponse.json({ methods: rows });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const parsed = methodSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shipping method" }, { status: 400 });
  }

  const db = getDb();
  const id = crypto.randomUUID();
  const code = slugify(parsed.data.code || parsed.data.name) || `ship-${id.slice(0, 6)}`;
  db.insert(shippingMethods)
    .values({
      id,
      ...parsed.data,
      code,
      freeAbovePaise: parsed.data.freeAbovePaise ?? null,
    })
    .run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
