import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { customInquiries } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const db = getDb();
  db.delete(customInquiries).where(eq(customInquiries.id, id)).run();
  return NextResponse.json({ ok: true });
}
