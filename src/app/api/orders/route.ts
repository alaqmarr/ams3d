import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { getProductById } from "@/lib/catalog";
import { validatePincode } from "@/lib/pincode";
import { getSiteConfig } from "@/lib/settings";
import { sendMetaConversionEvent } from "@/lib/meta";

const orderItemInputSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable().optional(),
  colorId: z.string().nullable().optional(),
  quantity: z.number().int().min(1).max(200),
  customizations: z.record(z.string(), z.unknown()).default({}),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email().max(120),
  customerPhone: z.string().trim().min(7).max(24),
  addressLine1: z.string().trim().max(240).default(""),
  addressLine2: z.string().trim().max(240).default(""),
  landmark: z.string().trim().max(160).default(""),
  city: z.string().trim().max(100).default(""),
  state: z.string().trim().max(100).default(""),
  pincode: z.string().trim().min(4).max(12),
  country: z.string().trim().max(80).default("India"),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  formattedMapAddress: z.string().trim().max(350).default(""),
  shippingMethodId: z.string().min(1),
  paymentMethod: z.enum(["cod", "upi_manual"]).default("cod"),
  customerNotes: z.string().trim().max(1000).default(""),
  items: z.array(orderItemInputSchema).min(1).max(40),
});

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `AMS-${year}-${suffix}`;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please verify all customer and address fields.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const resolvedItems: Array<{
    productId: string;
    productName: string;
    variantId: string | null;
    variantName: string;
    colorId: string | null;
    colorName: string;
    colorHex: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
    customizationsJson: string;
  }> = [];

  let subtotalPaise = 0;

  for (const item of input.items) {
    const product = await getProductById(item.productId);
    if (!product || !product.active) {
      return NextResponse.json(
        { error: "One or more selected products are no longer available." },
        { status: 400 }
      );
    }

    let unitPricePaise = product.basePricePaise;
    let variantName = "";
    let variantId: string | null = null;

    if (item.variantId) {
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) {
        return NextResponse.json(
          { error: `Invalid variant selected for ${product.name}.` },
          { status: 400 }
        );
      }
      variantId = variant.id;
      variantName = variant.name;
      unitPricePaise += variant.priceDeltaPaise;
    } else if (product.variants.length > 0) {
      const firstVariant = product.variants[0];
      variantId = firstVariant.id;
      variantName = firstVariant.name;
      unitPricePaise += firstVariant.priceDeltaPaise;
    }

    let colorId: string | null = null;
    let colorName = "";
    let colorHex = "";
    if (item.colorId) {
      const color = product.colors.find((c) => c.id === item.colorId);
      if (color) {
        colorId = color.id;
        colorName = color.name;
        colorHex = color.hex;
        unitPricePaise += color.surchargePaise;
      }
    }

    const customValues = item.customizations || {};
    for (const opt of product.customOptions) {
      const rawVal = customValues[opt.fieldKey];
      const hasValue =
        rawVal !== undefined &&
        rawVal !== null &&
        String(rawVal).trim() !== "" &&
        rawVal !== false;

      if (opt.required && !hasValue) {
        return NextResponse.json(
          {
            error: `Required customization "${opt.label}" is missing for ${product.name}.`,
          },
          { status: 400 }
        );
      }

      if (hasValue) {
        unitPricePaise += opt.priceDeltaPaise;
        if (opt.choices.length > 0) {
          const matchedChoice = opt.choices.find(
            (c) => c.value === String(rawVal) || c.label === String(rawVal)
          );
          if (matchedChoice?.priceDeltaPaise) {
            unitPricePaise += matchedChoice.priceDeltaPaise;
          }
        }
      }
    }

    unitPricePaise = Math.max(0, unitPricePaise);
    const lineTotalPaise = unitPricePaise * item.quantity;
    subtotalPaise += lineTotalPaise;

    resolvedItems.push({
      productId: product.id,
      productName: product.name,
      variantId,
      variantName,
      colorId,
      colorName,
      colorHex,
      quantity: item.quantity,
      unitPricePaise,
      lineTotalPaise,
      customizationsJson: JSON.stringify(customValues),
    });
  }

  const pinResult = await validatePincode({
    pincode: input.pincode,
    subtotalPaise,
  });

  if (!pinResult.serviceable) {
    return NextResponse.json(
      { error: pinResult.message },
      { status: 400 }
    );
  }

  const selectedMethod = pinResult.shippingMethods.find(
    (m) => m.id === input.shippingMethodId
  );

  if (!selectedMethod) {
    return NextResponse.json(
      { error: "Selected shipping method is not available for this PIN code." },
      { status: 400 }
    );
  }

  if (!selectedMethod.isPickup && input.addressLine1.trim().length < 4) {
    return NextResponse.json(
      { error: "Delivery street address is required for courier shipping." },
      { status: 400 }
    );
  }

  const siteConfig = await getSiteConfig();
  if (
    input.paymentMethod === "cod" &&
    (!siteConfig.shipping.allowCod || !pinResult.codAvailable)
  ) {
    return NextResponse.json(
      { error: "Cash on Delivery is unavailable for this PIN code." },
      { status: 400 }
    );
  }

  const shippingCostPaise = selectedMethod.costPaise;
  const totalPaise = subtotalPaise + shippingCostPaise;

  const db = getDb();
  const orderId = crypto.randomUUID();
  const orderNumber = generateOrderNumber();
  const now = new Date();

  db.transaction(() => {
    db.insert(orders)
      .values({
        id: orderId,
        orderNumber,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        addressLine1: selectedMethod.isPickup
          ? `${siteConfig.contact.addressLine} (Studio Pickup)`
          : input.addressLine1,
        addressLine2: input.addressLine2,
        landmark: input.landmark,
        city: input.city || pinResult.city || siteConfig.contact.city,
        state: input.state || pinResult.state || siteConfig.contact.state,
        pincode: input.pincode,
        country: input.country || siteConfig.shipping.defaultCountry,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        formattedMapAddress: input.formattedMapAddress,
        shippingMethodId: selectedMethod.id,
        shippingMethodName: selectedMethod.name,
        shippingCostPaise,
        subtotalPaise,
        totalPaise,
        paymentMethod: input.paymentMethod,
        paymentStatus: "pending",
        status: "new",
        customerNotes: input.customerNotes,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    for (const item of resolvedItems) {
      db.insert(orderItems)
        .values({
          id: crypto.randomUUID(),
          orderId,
          ...item,
        })
        .run();
    }
  });

  // Fire non-blocking server-side Purchase event to Meta Conversions API (no-ops if unconfigured)
  void sendMetaConversionEvent({
    eventName: "Purchase",
    eventId: orderNumber,
    eventSourceUrl: `${(siteConfig.seo.siteUrl || "https://ams4printing.com").replace(/\/+$/, "")}/checkout`,
    userData: {
      email: input.customerEmail,
      phone: input.customerPhone,
      city: input.city || pinResult.city || siteConfig.contact.city,
      state: input.state || pinResult.state || siteConfig.contact.state,
      pincode: input.pincode,
      country: input.country || siteConfig.shipping.defaultCountry,
      clientIp: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: req.headers.get("user-agent") || undefined,
    },
    customData: {
      currency: siteConfig.brand.currencyCode || "INR",
      value: Number((totalPaise / 100).toFixed(2)),
      contentIds: resolvedItems.map((i) => i.productId),
      numItems: resolvedItems.reduce((sum, i) => sum + i.quantity, 0),
    },
  }).catch(() => {});

  return NextResponse.json(
    {
      ok: true,
      orderNumber,
      orderId,
      subtotalPaise,
      shippingCostPaise,
      totalPaise,
      shippingMethodName: selectedMethod.name,
    },
    { status: 201 }
  );
}
