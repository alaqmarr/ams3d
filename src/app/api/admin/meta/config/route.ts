import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth-guard";
import {
  clearMetaCredentials,
  getMaskedMetaStatus,
  listMetaPostsAndCampaigns,
  saveMetaCredentials,
  sendMetaConversionEvent,
  testMetaConnection,
} from "@/lib/meta";
import { getSiteConfig } from "@/lib/settings";

const metaConfigSchema = z.object({
  graphApiVersion: z.string().trim().max(20).optional(),
  appId: z.string().trim().max(120).optional(),
  appSecret: z.string().trim().max(240).optional(),
  accessToken: z.string().trim().max(600).optional(),
  pageId: z.string().trim().max(120).optional(),
  instagramBusinessAccountId: z.string().trim().max(120).optional(),
  instagramHandle: z.string().trim().max(120).optional(),
  adAccountId: z.string().trim().max(120).optional(),
  catalogId: z.string().trim().max(120).optional(),
  pixelId: z.string().trim().max(120).optional(),
  capiTestEventCode: z.string().trim().max(120).optional(),
  autoTagProductOnPublish: z.boolean().optional(),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const [status, data, siteConfig] = await Promise.all([
    getMaskedMetaStatus(),
    listMetaPostsAndCampaigns(),
    getSiteConfig(),
  ]);

  const baseUrl = (siteConfig.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );

  return NextResponse.json({
    status,
    posts: data.posts,
    campaigns: data.campaigns,
    feedUrl: `${baseUrl}/api/feeds/meta-catalog.csv`,
  });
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

  const parsed = metaConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Meta credential fields." },
      { status: 400 }
    );
  }

  await saveMetaCredentials(parsed.data);
  const status = await getMaskedMetaStatus();
  return NextResponse.json({ ok: true, status });
}

export async function DELETE() {
  const { error } = await requireAdminApi();
  if (error) return error;

  await clearMetaCredentials();
  const status = await getMaskedMetaStatus();
  return NextResponse.json({ ok: true, status });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: { action?: string } = {};
  try {
    body = (await req.json()) as { action?: string };
  } catch {
    body = {};
  }

  if (body.action === "test") {
    const result = await testMetaConnection();
    return NextResponse.json(result);
  }

  if (body.action === "test_capi") {
    try {
      const config = await getSiteConfig();
      const result = await sendMetaConversionEvent({
        eventName: "PageView",
        eventId: `test-${crypto.randomBytes(4).toString("hex")}`,
        eventSourceUrl: config.seo.siteUrl || "https://ams4printing.com",
      });
      return NextResponse.json({ ok: result.sent, ...result });
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          message: err instanceof Error ? err.message : "CAPI test failed.",
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
