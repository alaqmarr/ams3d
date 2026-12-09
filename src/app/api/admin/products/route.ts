import crypto from "crypto";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import {
  categories,
  filamentColors,
  productColors,
  productCustomOptions,
  productImages,
  products,
  productVariants,
} from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { invalidateCatalogCaches } from "@/lib/catalog";
import { slugify } from "@/lib/format";

const variantSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(60).default(""),
  priceDeltaPaise: z.number().int().default(0),
  dimensionsMm: z.string().trim().max(80).default(""),
  weightGrams: z.number().int().min(0).default(150),
  inStock: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

const customOptionSchema = z.object({
  id: z.string().optional(),
  fieldKey: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  fieldType: z.enum([
    "text",
    "textarea",
    "select",
    "radio",
    "color_picker",
    "font_picker",
    "file_upload",
    "checkbox",
    "number",
  ]),
  required: z.boolean().default(false),
  placeholder: z.string().trim().max(160).default(""),
  helpText: z.string().trim().max(260).default(""),
  maxLength: z.number().int().nullable().optional(),
  priceDeltaPaise: z.number().int().default(0),
  choices: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        value: z.string().trim().min(1),
        priceDeltaPaise: z.number().int().optional(),
        hex: z.string().trim().optional(),
      })
    )
    .default([]),
  sortOrder: z.number().int().default(0),
});

const imageSchema = z.object({
  id: z.string().optional(),
  url: z.string().trim().min(1),
  alt: z.string().trim().max(200).default(""),
  colorId: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const productPayloadSchema = z.object({
  categoryId: z.string().nullable().optional(),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(160).optional(),
  shortDescription: z.string().trim().max(400).default(""),
  description: z.string().trim().max(6000).default(""),
  basePricePaise: z.number().int().min(0),
  compareAtPricePaise: z.number().int().nullable().optional(),
  sku: z.string().trim().max(60).default(""),
  leadTimeDays: z.number().int().min(1).max(60).default(3),
  weightGrams: z.number().int().min(1).max(50000).default(150),
  isCustomizable: z.boolean().default(true),
  show3dPreview: z.boolean().default(false),
  isCultural: z.boolean().default(false),
  previewPreset: z
    .enum(["nameplate", "keychain", "stand", "lamp", "planter", "general"])
    .default("nameplate"),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  seoTitle: z.string().trim().max(160).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  instagramPostUrl: z.string().trim().max(500).default(""),
  instagramMediaId: z.string().trim().max(120).default(""),
  metaCatalogItemId: z.string().trim().max(120).default(""),
  colorIds: z.array(z.string()).default([]),
  images: z.array(imageSchema).default([]),
  variants: z.array(variantSchema).default([]),
  customOptions: z.array(customOptionSchema).default([]),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const db = getDb();
  const rows = db.select().from(products).orderBy(desc(products.createdAt)).all();
  const cats = db.select().from(categories).all();
  const catMap = new Map(cats.map((c) => [c.id, c.name]));
  const imgs = db.select().from(productImages).all();
  const vars = db.select().from(productVariants).all();
  const opts = db.select().from(productCustomOptions).all();
  const pCols = db.select().from(productColors).all();
  const allColors = db.select().from(filamentColors).all();

  const items = rows.map((p) => ({
    ...p,
    categoryName: p.categoryId ? catMap.get(p.categoryId) || "Uncategorized" : "Uncategorized",
    primaryImageUrl: imgs.find((i) => i.productId === p.id)?.url || "",
    variantCount: vars.filter((v) => v.productId === p.id).length,
    optionCount: opts.filter((o) => o.productId === p.id).length,
    colorCount: pCols.filter((c) => c.productId === p.id).length,
  }));

  return NextResponse.json({ products: items, categories: cats, colors: allColors });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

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
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date();
  let slug = slugify(data.slug || data.name) || `item-${id.slice(0, 6)}`;
  const existing = db.select({ id: products.id }).from(products).where(eq(products.slug, slug)).get();
  if (existing) {
    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  db.transaction(() => {
    db.insert(products)
      .values({
        id,
        categoryId: data.categoryId || null,
        name: data.name,
        slug,
        shortDescription: data.shortDescription,
        description: data.description,
        basePricePaise: data.basePricePaise,
        compareAtPricePaise: data.compareAtPricePaise ?? null,
        sku: data.sku || `AMS-${id.slice(0, 6).toUpperCase()}`,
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
        createdAt: now,
        updatedAt: now,
      })
      .run();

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
          id: crypto.randomUUID(),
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
          id: crypto.randomUUID(),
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
  return NextResponse.json({ ok: true, id, slug }, { status: 201 });
}
