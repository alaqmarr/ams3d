import { desc, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getSqliteHealth } from "@/db";
import {
  categories,
  customInquiries,
  filamentColors,
  orders,
  products,
  serviceablePincodes,
} from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { getRedisHealth } from "@/lib/redis";
import { getMaskedR2Status } from "@/lib/storage";

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const db = getDb();
  const productCount = db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .get()?.count || 0;
  const categoryCount = db
    .select({ count: sql<number>`count(*)` })
    .from(categories)
    .get()?.count || 0;
  const colorCount = db
    .select({ count: sql<number>`count(*)` })
    .from(filamentColors)
    .get()?.count || 0;
  const orderCount = db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .get()?.count || 0;
  const activePrintCount = db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .where(sql`status IN ('new', 'design_review', 'printing', 'quality_check')`)
    .get()?.count || 0;
  const revenuePaise = db
    .select({ sum: sql<number>`coalesce(sum(total_paise), 0)` })
    .from(orders)
    .where(sql`status != 'cancelled'`)
    .get()?.sum || 0;
  const inquiryCount = db
    .select({ count: sql<number>`count(*)` })
    .from(customInquiries)
    .where(sql`status = 'new'`)
    .get()?.count || 0;
  const pincodeCount = db
    .select({ count: sql<number>`count(*)` })
    .from(serviceablePincodes)
    .get()?.count || 0;

  const recentOrders = db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(6)
    .all();

  const [redis, r2] = await Promise.all([getRedisHealth(), getMaskedR2Status()]);
  const sqlite = getSqliteHealth();

  return NextResponse.json({
    stats: {
      productCount,
      categoryCount,
      colorCount,
      orderCount,
      activePrintCount,
      revenuePaise,
      newInquiryCount: inquiryCount,
      pincodeCount,
    },
    recentOrders,
    health: {
      sqlite,
      redis,
      r2,
    },
  });
}
