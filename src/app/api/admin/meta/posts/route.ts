import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth-guard";
import {
  linkInstagramPostToProduct,
  listMetaPostsAndCampaigns,
  publishInstagramPost,
  syncInstagramMedia,
  unlinkInstagramPost,
} from "@/lib/meta";

const publishSchema = z.object({
  action: z.literal("publish"),
  productId: z.string().optional(),
  imageUrl: z.string().trim().min(1).max(600),
  mediaType: z.enum(["IMAGE", "REELS"]).default("IMAGE"),
  caption: z.string().trim().min(1).max(2200),
  hashtags: z.string().trim().max(500).default(""),
  autoLinkProduct: z.boolean().default(true),
  attachShoppingTag: z.boolean().default(false),
});

const linkSchema = z.object({
  action: z.literal("link"),
  productId: z.string().trim().min(1),
  permalink: z.string().trim().min(4).max(500),
  igMediaId: z.string().trim().max(120).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  caption: z.string().trim().max(2200).optional(),
  igAccountHandle: z.string().trim().max(120).optional(),
  mediaType: z.enum(["IMAGE", "REELS", "CAROUSEL_ALBUM"]).optional(),
});

const unlinkSchema = z.object({
  action: z.literal("unlink"),
  postId: z.string().optional(),
  productId: z.string().optional(),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const data = await listMetaPostsAndCampaigns();
  return NextResponse.json({ posts: data.posts });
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
      const result = await syncInstagramMedia();
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, posts: data.posts });
    }

    if (body.action === "publish") {
      const parsed = publishSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Please provide a valid media URL and caption." },
          { status: 400 }
        );
      }
      const result = await publishInstagramPost(parsed.data);
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, posts: data.posts });
    }

    if (body.action === "link") {
      const parsed = linkSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Select a product and enter a valid Instagram post URL." },
          { status: 400 }
        );
      }
      const result = await linkInstagramPostToProduct(parsed.data);
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ...result, posts: data.posts });
    }

    if (body.action === "unlink") {
      const parsed = unlinkSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      }
      await unlinkInstagramPost(parsed.data);
      const data = await listMetaPostsAndCampaigns();
      return NextResponse.json({ ok: true, posts: data.posts });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Meta Instagram action failed.",
      },
      { status: 400 }
    );
  }
}
