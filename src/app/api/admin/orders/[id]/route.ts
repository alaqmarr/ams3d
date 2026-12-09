import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";

const patchOrderSchema = z.object({
  status: z
    .enum([
      "new",
      "design_review",
      "printing",
      "quality_check",
      "shipped",
      "delivered",
      "cancelled",
    ])
    .optional(),
  paymentStatus: z.enum(["pending", "paid", "refunded"]).optional(),
  trackingNumber: z.string().trim().max(120).optional(),
  trackingUrl: z.string().trim().max(500).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const db = getDb();
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .all();

  return NextResponse.json({ order, items });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await context.params;
  const parsed = patchOrderSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
  }
  const db = getDb();
  const existing = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  db.update(orders)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, id))
    .run();

  const updated = db.select().from(orders).where(eq(orders.id, id)).get();
  return NextResponse.json({ ok: true, order: updated });
}
