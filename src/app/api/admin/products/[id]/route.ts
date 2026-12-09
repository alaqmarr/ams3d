import crypto from "crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  productColors,
  productCustomOptions,
  productImages,
  products,
  productVariants,
} from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { getProductById, invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";
import { productPayloadSchema } from "@/app/api/admin/products/route";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product });
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const db = getDb();
  const existing = db.select().from(products).where(eq(products.id, id)).get();
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = productPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid product data",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const now = new Date();
  let slug = slugify(data.slug || data.name) || existing.slug;
  const conflict = db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, slug))
    .get();
  if (conflict && conflict.id !== id) {
    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  db.transaction(() => {
    db.update(products)
      .set({
        categoryId: data.categoryId || null,
        name: data.name,
        slug,
        shortDescription: data.shortDescription,
        description: data.description,
        basePricePaise: data.basePricePaise,
        compareAtPricePaise: data.compareAtPricePaise ?? null,
        sku: data.sku,
        leadTimeDays: data.leadTimeDays,
        weightGrams: data.weightGrams,
        isCustomizable: data.isCustomizable,
        show3dPreview: data.show3dPreview,
        isCultural: data.isCultural,
        previewPreset: data.previewPreset,
        featured: data.featured,
        active: data.active,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        instagramPostUrl: data.instagramPostUrl,
        instagramMediaId: data.instagramMediaId,
        metaCatalogItemId: data.metaCatalogItemId,
        updatedAt: now,
      })
      .where(eq(products.id, id))
      .run();

    db.delete(productImages).where(eq(productImages.productId, id)).run();
    db.delete(productVariants).where(eq(productVariants.productId, id)).run();
    db.delete(productCustomOptions)
      .where(eq(productCustomOptions.productId, id))
      .run();
    db.delete(productColors).where(eq(productColors.productId, id)).run();

    data.images.forEach((img, idx) => {
      db.insert(productImages)
        .values({
          id: crypto.randomUUID(),
          productId: id,
          url: img.url,
          alt: img.alt || data.name,
          colorId: img.colorId || null,
          sortOrder: idx,
        })
        .run();
    });

    data.variants.forEach((v, idx) => {
      db.insert(productVariants)
        .values({
          id: v.id || crypto.randomUUID(),
          productId: id,
          name: v.name,
          sku: v.sku,
          priceDeltaPaise: v.priceDeltaPaise,
          dimensionsMm: v.dimensionsMm,
          weightGrams: v.weightGrams,
          inStock: v.inStock,
          sortOrder: idx,
        })
        .run();
    });

    data.customOptions.forEach((o, idx) => {
      db.insert(productCustomOptions)
        .values({
          id: o.id || crypto.randomUUID(),
          productId: id,
          fieldKey: slugify(o.fieldKey).replace(/-/g, "_") || `option_${idx + 1}`,
          label: o.label,
          fieldType: o.fieldType,
          required: o.required,
          placeholder: o.placeholder,
          helpText: o.helpText,
          maxLength: o.maxLength ?? null,
          priceDeltaPaise: o.priceDeltaPaise,
          choicesJson: JSON.stringify(o.choices || []),
          sortOrder: idx,
        })
        .run();
    });

    data.colorIds.forEach((colorId) => {
      db.insert(productColors)
        .values({
          id: crypto.randomUUID(),
          productId: id,
          colorId,
        })
        .onConflictDoNothing()
        .run();
    });
  });

  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true, id, slug });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await context.params;
  const db = getDb();
  db.delete(products).where(eq(products.id, id)).run();
  await invalidateCatalogCaches();
  return NextResponse.json({ ok: true });
}
