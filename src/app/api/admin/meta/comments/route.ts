import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth-guard";
import { getMediaComments, replyToInstagramComment } from "@/lib/meta";

const replySchema = z.object({
  commentId: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(1000),
});

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const mediaId = (searchParams.get("mediaId") || "").trim();
  if (!mediaId) {
    return NextResponse.json(
      { error: "mediaId query parameter is required." },
      { status: 400 }
    );
  }

  try {
    const comments = await getMediaComments(mediaId);
    return NextResponse.json({ comments });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to load IG comments.",
      },
      { status: 400 }
    );
  }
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

  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Comment ID and reply message are required." },
      { status: 400 }
    );
  }

  try {
    const result = await replyToInstagramComment(
      parsed.data.commentId,
      parsed.data.message
    );
    return NextResponse.json({ ok: true, id: result.id || "" });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to send comment reply.",
      },
      { status: 400 }
    );
  }
}
