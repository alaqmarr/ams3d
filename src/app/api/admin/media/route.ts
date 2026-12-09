import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { deleteAsset, uploadAsset } from "@/lib/storage";

const ALLOWED_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".gif",
  ".avif",
  ".ico",
  ".pdf",
  ".stl",
  ".3mf",
]);

const MAX_BYTES = 15 * 1024 * 1024; // 15MB

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const db = getDb();
  const assets = db
    .select()
    .from(mediaAssets)
    .orderBy(desc(mediaAssets.createdAt))
    .limit(200)
    .all();

  return NextResponse.json({ assets });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "studio");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file selected" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 15 MB limit." },
        { status: 400 }
      );
    }

    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: "Unsupported file format." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const asset = await uploadAsset({
      buffer,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      folder,
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing asset id" }, { status: 400 });
  }

  const deleted = await deleteAsset(id);
  if (!deleted) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
