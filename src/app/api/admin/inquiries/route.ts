import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { customInquiries } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const db = getDb();
  const rows = db
    .select()
    .from(customInquiries)
    .orderBy(desc(customInquiries.createdAt))
    .all();
  return NextResponse.json({ inquiries: rows });
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["new", "quoted", "accepted", "archived"]).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid inquiry update" }, { status: 400 });
  }
  const db = getDb();
  const { id, ...updates } = parsed.data;
  db.update(customInquiries).set(updates).where(eq(customInquiries.id, id)).run();
  return NextResponse.json({ ok: true });
}
