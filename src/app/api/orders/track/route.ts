import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";

const trackSchema = z.object({
  orderNumber: z.string().trim().min(4).max(32),
  contact: z.string().trim().min(4).max(120),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter both your Order Number and Email or Phone." },
      { status: 400 }
    );
  }

  const db = getDb();
  const order = db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, parsed.data.orderNumber.toUpperCase()))
    .get();

  if (!order) {
    return NextResponse.json(
      { error: "No order found matching that Order Number." },
      { status: 404 }
    );
  }

  const contactNorm = parsed.data.contact.toLowerCase().replace(/\s+/g, "");
  const phoneNorm = order.customerPhone.replace(/\s+/g, "").toLowerCase();
  const emailNorm = order.customerEmail.toLowerCase();

  if (
    emailNorm !== contactNorm &&
    !phoneNorm.endsWith(contactNorm.slice(-6)) &&
    phoneNorm !== contactNorm
  ) {
    return NextResponse.json(
      { error: "Contact details do not match this order." },
      { status: 403 }
    );
  }

  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .all();

  return NextResponse.json({
    order: {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      customerName: order.customerName,
      city: order.city,
      state: order.state,
      pincode: order.pincode,
      shippingMethodName: order.shippingMethodName,
      shippingCostPaise: order.shippingCostPaise,
      subtotalPaise: order.subtotalPaise,
      totalPaise: order.totalPaise,
      trackingNumber: order.trackingNumber,
      trackingUrl: order.trackingUrl,
      lat: order.lat,
      lng: order.lng,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
    items: items.map((i) => ({
      id: i.id,
      productName: i.productName,
      variantName: i.variantName,
      colorName: i.colorName,
      colorHex: i.colorHex,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      lineTotalPaise: i.lineTotalPaise,
      customizationsJson: i.customizationsJson,
    })),
  });
}
