import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { customInquiries } from "@/db/schema";
import { rateLimitCheck } from "@/lib/redis";

const inquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().max(30).default(""),
  projectTitle: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(3000),
  preferredMaterial: z.string().trim().max(80).default(""),
  preferredColor: z.string().trim().max(80).default(""),
  quantity: z.number().int().min(1).max(10000).default(1),
  referenceFileUrl: z.string().trim().max(500).default(""),
  pincode: z.string().trim().max(12).default(""),
});

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = await rateLimitCheck(`inquiry:${ip}`, 10, 300);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many quote requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fill in your name, email, project title, and brief.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = crypto.randomUUID();
  db.insert(customInquiries)
    .values({
      id,
      ...parsed.data,
      status: "new",
      createdAt: new Date(),
    })
    .run();

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
