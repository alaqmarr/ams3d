import { NextResponse } from "next/server";
import { z } from "zod";
import { seedStarterCatalog } from "@/db/seed";
import { requireAdminApi } from "@/lib/auth-guard";
import {
  getMaskedMapsStatus,
  saveCartoApiKey,
  testCartoKey,
} from "@/lib/maps";
import { cacheFlushApp, getRedisHealth } from "@/lib/redis";
import {
  clearR2Credentials,
  getMaskedR2Status,
  saveR2Credentials,
  testR2Connection,
} from "@/lib/storage";

const r2Schema = z.object({
  accountId: z.string().trim().min(4).max(120),
  accessKeyId: z.string().trim().min(4).max(160),
  secretAccessKey: z.string().trim().min(4).max(200),
  bucketName: z.string().trim().min(2).max(120),
  publicUrl: z.string().trim().url().max(300),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const [r2, redis, maps] = await Promise.all([
    getMaskedR2Status(),
    getRedisHealth(),
    getMaskedMapsStatus(),
  ]);
  return NextResponse.json({ r2, redis, maps });
}

export async function PUT(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = r2Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fill in all R2 fields including a valid Public URL.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  await saveR2Credentials(parsed.data);
  const status = await getMaskedR2Status();
  return NextResponse.json({ ok: true, r2: status });
}

export async function DELETE() {
  const { error } = await requireAdminApi();
  if (error) return error;

  await clearR2Credentials();
  const status = await getMaskedR2Status();
  return NextResponse.json({ ok: true, r2: status });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: { action?: string; apiKey?: string } = {};
  try {
    body = (await req.json()) as { action?: string; apiKey?: string };
  } catch {
    body = {};
  }

  if (body.action === "test_r2") {
    const result = await testR2Connection();
    return NextResponse.json(result);
  }

  if (body.action === "save_maps_key") {
    await saveCartoApiKey(String(body.apiKey || ""));
    const maps = await getMaskedMapsStatus();
    return NextResponse.json({ ok: true, maps });
  }

  if (body.action === "test_maps") {
    const result = await testCartoKey();
    return NextResponse.json(result);
  }

  if (body.action === "flush_cache") {
    await cacheFlushApp();
    const redis = await getRedisHealth();
    return NextResponse.json({
      ok: true,
      message: "Application cache cleared cleanly.",
      redis,
    });
  }

  if (body.action === "seed_catalog") {
    const summary = await seedStarterCatalog();
    return NextResponse.json({ ok: true, summary });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
