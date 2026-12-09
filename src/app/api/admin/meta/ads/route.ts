import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth-guard";
import {
  createMetaAdCampaign,
  listMetaPostsAndCampaigns,
  syncMetaCampaigns,
  updateMetaCampaignStatus,
} from "@/lib/meta";

const createCampaignSchema = z.object({
  action: z.literal("create"),
  name: z.string().trim().min(2).max(160),
  objective: z
    .enum([
      "OUTCOME_TRAFFIC",
      "OUTCOME_SALES",
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_LEADS",
    ])
    .default("OUTCOME_TRAFFIC"),
  dailyBudgetRupees: z.number().min(100).max(500000).default(500),
  productId: z.string().optional(),
  targetUrl: z.string().trim().max(500).optional(),
  instagramPermalink: z.string().trim().max(500).optional(),
});

const statusSchema = z.object({
  action: z.literal("status"),
  id: z.string().trim().min(1),
  status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const data = await listMetaPostsAndCampaigns();
  return NextResponse.json({ campaigns: data.campaigns });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: { action?: string };
  try {
    body = (await req.json()) as { action?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (body.action === "sync") {
      const result = await syncMetaCampaigns();
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, campaigns: data.campaigns });
    }

    if (body.action === "create") {
      const parsed = createCampaignSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Please provide a valid campaign name and daily budget (min ₹100)." },
          { status: 400 }
        );
      }
      const result = await createMetaAdCampaign(parsed.data);
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, campaigns: data.campaigns });
    }

    if (body.action === "status") {
      const parsed = statusSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid campaign status" }, { status: 400 });
      }
      const result = await updateMetaCampaignStatus(
        parsed.data.id,
        parsed.data.status
      );
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, campaigns: data.campaigns });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Meta Ads operation failed.",
      },
      { status: 400 }
    );
  }
}
