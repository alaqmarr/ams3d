import crypto from "crypto";
import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { serviceablePincodes } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";

const pincodeRuleSchema = z.object({
  pattern: z.string().trim().min(1).max(20),
  city: z.string().trim().max(100).default(""),
  state: z.string().trim().max(100).default(""),
  zone: z.string().trim().min(1).max(80).default("National"),
  extraFeePaise: z.number().int().min(0).default(0),
  etaDaysOverride: z.number().int().min(1).max(60).nullable().optional(),
  codAvailable: z.boolean().default(true),
  active: z.boolean().default(true),
});

const bulkSchema = z.object({
  rules: z.array(pincodeRuleSchema).min(1).max(500),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const db = getDb();
  const rows = db
    .select()
    .from(serviceablePincodes)
    .orderBy(asc(serviceablePincodes.pattern))
    .all();

  return NextResponse.json({ pincodes: rows });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = getDb();

  if (body && typeof body === "object" && "rules" in body) {
    const parsedBulk = bulkSchema.safeParse(body);
    if (!parsedBulk.success) {
      return NextResponse.json(
        { error: "Invalid bulk pin code payload" },
        { status: 400 }
      );
    }

    let added = 0;
    db.transaction(() => {
      for (const r of parsedBulk.data.rules) {
        db.insert(serviceablePincodes)
          .values({
            id: crypto.randomUUID(),
            pattern: r.pattern.trim(),
            city: r.city,
            state: r.state,
            zone: r.zone,
            extraFeePaise: r.extraFeePaise,
            etaDaysOverride: r.etaDaysOverride ?? null,
            codAvailable: r.codAvailable,
            active: r.active,
          })
          .onConflictDoUpdate({
            target: serviceablePincodes.pattern,
            set: {
              city: r.city,
              state: r.state,
              zone: r.zone,
              extraFeePaise: r.extraFeePaise,
              etaDaysOverride: r.etaDaysOverride ?? null,
              codAvailable: r.codAvailable,
              active: r.active,
            },
          })
          .run();
        added++;
      }
    });
    await invalidateCatalogCaches();
    return NextResponse.json({ ok: true, count: added }, { status: 201 });
  }

  const parsed = pincodeRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pin code rule" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  db.insert(serviceablePincodes)
    .values({
      id,
      pattern: parsed.data.pattern.trim(),
      city: parsed.data.city,
      state: parsed.data.state,
      zone: parsed.data.zone,
      extraFeePaise: parsed.data.extraFeePaise,
      etaDaysOverride: parsed.data.etaDaysOverride ?? null,
      codAvailable: parsed.data.codAvailable,
      active: parsed.data.active,
    })
    .run();

  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
