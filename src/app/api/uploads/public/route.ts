import { NextResponse } from "next/server";
import { rateLimitCheck } from "@/lib/redis";
import { uploadAsset } from "@/lib/storage";

const ALLOWED_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".pdf",
  ".stl",
  ".3mf",
  ".obj",
]);

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = await rateLimitCheck(`pub-upload:${ip}`, 15, 300);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 10 MB limit." },
        { status: 400 }
      );
    }

    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Upload PNG, JPG, WEBP, SVG, PDF, STL, OBJ, or 3MF.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadAsset({
      buffer,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      folder: "customer-refs",
    });

    return NextResponse.json({ asset: uploaded }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload reference file.",
      },
      { status: 500 }
    );
  }
}
