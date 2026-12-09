import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const db = getDb();

  let orderRows = db.select().from(orders).orderBy(desc(orders.createdAt)).all();
  if (status && status !== "all") {
    orderRows = orderRows.filter((o) => o.status === status);
  }

  const allItems = db.select().from(orderItems).all();
  const enriched = orderRows.map((o) => ({
    ...o,
    itemCount: allItems
      .filter((i) => i.orderId === o.id)
      .reduce((acc, i) => acc + i.quantity, 0),
  }));

  return NextResponse.json({ orders: enriched });
}
