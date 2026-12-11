import { cache } from "react";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  filamentColors,
  productColors,
  productCustomOptions,
  productImages,
  products,
  productVariants,
  shippingMethods,
} from "@/db/schema";
import { cacheGet, cacheSet, cacheInvalidatePrefix } from "@/lib/redis";
import { safeParseChoices, type CustomChoice } from "@/lib/format";

export interface HydratedColor {
  id: string;
  name: string;
  hex: string;
  materialType: string;
  finish: "matte" | "silk" | "glossy" | "metallic";
  surchargePaise: number;
  inStock: boolean;
}

export interface HydratedImage {
  id: string;
  url: string;
  alt: string;
  colorId: string | null;
  sortOrder: number;
}

export interface HydratedVariant {
  id: string;
  name: string;
  sku: string;
  priceDeltaPaise: number;
  dimensionsMm: string;
  weightGrams: number;
  inStock: boolean;
  sortOrder: number;
}

export interface HydratedCustomOption {
  id: string;
  fieldKey: string;
  label: string;
  fieldType:
    | "text"
    | "textarea"
    | "select"
    | "radio"
    | "color_picker"
    | "font_picker"
    | "file_upload"
    | "checkbox"
    | "number";
  required: boolean;
  placeholder: string;
  helpText: string;
  maxLength: number | null;
  priceDeltaPaise: number;
  choices: CustomChoice[];
  sortOrder: number;
}

export interface HydratedProduct {
  id: string;
  categoryId: string | null;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  basePricePaise: number;
  compareAtPricePaise: number | null;
  sku: string;
  leadTimeDays: number;
  weightGrams: number;
  isCustomizable: boolean;
  show3dPreview: boolean;
  isCultural: boolean;
  culturalTradition: string;
  previewPreset:
    | "nameplate"
    | "keychain"
    | "stand"
    | "lamp"
    | "planter"
    | "general";
  featured: boolean;
  active: boolean;
  seoTitle: string;
  seoDescription: string;
  instagramPostUrl: string;
  instagramMediaId: string;
  metaCatalogItemId: string;
  updatedAt: string;
  images: HydratedImage[];
  variants: HydratedVariant[];
  customOptions: HydratedCustomOption[];
  colors: HydratedColor[];
}

export const getActiveCategories = cache(async () => {
  const cached = await cacheGet<
    Array<{
      id: string;
      name: string;
      slug: string;
      description: string;
      imageUrl: string;
      sortOrder: number;
    }>
  >("categories:active");
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      imageUrl: categories.imageUrl,
      sortOrder: categories.sortOrder,
    })
    .from(categories)
    .where(eq(categories.active, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();

  await cacheSet("categories:active", rows, 300);
  return rows;
});

export const getActiveColors = cache(async (): Promise<HydratedColor[]> => {
  const cached = await cacheGet<HydratedColor[]>("colors:active");
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select()
    .from(filamentColors)
    .where(eq(filamentColors.inStock, true))
    .orderBy(asc(filamentColors.sortOrder), asc(filamentColors.name))
    .all();

  await cacheSet("colors:active", rows, 300);
  return rows;
});

function hydrateProductList(
  productRows: Array<typeof products.$inferSelect>
): HydratedProduct[] {
  if (productRows.length === 0) return [];
  const db = getDb();
  const productIds = productRows.map((p) => p.id);

  const allCategories = db.select().from(categories).all();
  const catMap = new Map(allCategories.map((c) => [c.id, c]));

  const allImages = db
    .select()
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.sortOrder))
    .all();

  const allVariants = db
    .select()
    .from(productVariants)
    .where(inArray(productVariants.productId, productIds))
    .orderBy(asc(productVariants.sortOrder))
    .all();

  const allOptions = db
    .select()
    .from(productCustomOptions)
    .where(inArray(productCustomOptions.productId, productIds))
    .orderBy(asc(productCustomOptions.sortOrder))
    .all();

  const allProductColors = db
    .select()
    .from(productColors)
    .where(inArray(productColors.productId, productIds))
    .all();

  const allFilamentColors = db
    .select()
    .from(filamentColors)
    .orderBy(asc(filamentColors.sortOrder))
    .all();
  const colorMap = new Map(allFilamentColors.map((c) => [c.id, c]));

  const imagesByProduct = new Map<string, HydratedImage[]>();
  for (const img of allImages) {
    const bucket = imagesByProduct.get(img.productId) || [];
    bucket.push({
      id: img.id,
      url: img.url,
      alt: img.alt,
      colorId: img.colorId,
      sortOrder: img.sortOrder,
    });
    imagesByProduct.set(img.productId, bucket);
  }

  const variantsByProduct = new Map<string, HydratedVariant[]>();
  for (const v of allVariants) {
    const bucket = variantsByProduct.get(v.productId) || [];
    bucket.push({
      id: v.id,
      name: v.name,
      sku: v.sku,
      priceDeltaPaise: v.priceDeltaPaise,
      dimensionsMm: v.dimensionsMm,
      weightGrams: v.weightGrams,
      inStock: v.inStock,
      sortOrder: v.sortOrder,
    });
    variantsByProduct.set(v.productId, bucket);
  }

  const optionsByProduct = new Map<string, HydratedCustomOption[]>();
  for (const opt of allOptions) {
    const bucket = optionsByProduct.get(opt.productId) || [];
    bucket.push({
      id: opt.id,
      fieldKey: opt.fieldKey,
      label: opt.label,
      fieldType: opt.fieldType,
      required: opt.required,
      placeholder: opt.placeholder,
      helpText: opt.helpText,
      maxLength: opt.maxLength,
      priceDeltaPaise: opt.priceDeltaPaise,
      choices: safeParseChoices(opt.choicesJson),
      sortOrder: opt.sortOrder,
    });
    optionsByProduct.set(opt.productId, bucket);
  }

  const colorsByProduct = new Map<string, HydratedColor[]>();
  for (const pc of allProductColors) {
    const c = colorMap.get(pc.colorId);
    if (!c) continue;
    const bucket = colorsByProduct.get(pc.productId) || [];
    bucket.push({
      id: c.id,
      name: c.name,
      hex: c.hex,
      materialType: c.materialType,
      finish: c.finish,
      surchargePaise: c.surchargePaise,
      inStock: c.inStock,
    });
    colorsByProduct.set(pc.productId, bucket);
  }

  return productRows.map((p) => {
    const cat = p.categoryId ? catMap.get(p.categoryId) : undefined;
    return {
      id: p.id,
      categoryId: p.categoryId,
      categoryName: cat?.name || "Custom 3D",
      categorySlug: cat?.slug || "",
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      description: p.description,
      basePricePaise: p.basePricePaise,
      compareAtPricePaise: p.compareAtPricePaise,
      sku: p.sku,
      leadTimeDays: p.leadTimeDays,
      weightGrams: p.weightGrams,
      isCustomizable: p.isCustomizable,
      show3dPreview: Boolean(p.show3dPreview),
      isCultural: Boolean(p.isCultural),
      culturalTradition: p.culturalTradition || "",
      previewPreset: p.previewPreset,
      featured: p.featured,
      active: p.active,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      instagramPostUrl: p.instagramPostUrl || "",
      instagramMediaId: p.instagramMediaId || "",
      metaCatalogItemId: p.metaCatalogItemId || "",
      updatedAt:
        p.updatedAt instanceof Date
          ? p.updatedAt.toISOString()
          : new Date().toISOString(),
      images: imagesByProduct.get(p.id) || [],
      variants: variantsByProduct.get(p.id) || [],
      customOptions: optionsByProduct.get(p.id) || [],
      colors: colorsByProduct.get(p.id) || [],
    };
  });
}

const ALL_PRODUCTS_CACHE_KEY = "products:list:all:any:all";

export const getAllActiveProducts = cache(async (): Promise<HydratedProduct[]> => {
  const cached = await cacheGet<HydratedProduct[]>(ALL_PRODUCTS_CACHE_KEY);
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(desc(products.featured), desc(products.createdAt))
    .all();

  const hydrated = hydrateProductList(rows);
  await cacheSet(ALL_PRODUCTS_CACHE_KEY, hydrated, 300);
  return hydrated;
});

export async function getActiveProducts(opts?: {
  featuredOnly?: boolean;
  categorySlug?: string;
  culturalOnly?: boolean;
}): Promise<HydratedProduct[]> {
  let list = await getAllActiveProducts();
  if (opts?.featuredOnly) {
    list = list.filter((p) => p.featured);
  }
  if (opts?.categorySlug) {
    list = list.filter((p) => p.categorySlug === opts.categorySlug);
  }
  if (opts?.culturalOnly) {
    list = list.filter((p) => p.isCultural || p.categorySlug === "cultural");
  }
  return list;
}

export async function getRelatedProducts(
  excludeProductId: string,
  categorySlug: string,
  limit = 4
): Promise<HydratedProduct[]> {
  const all = await getAllActiveProducts();
  const candidates = all.filter((p) => p.id !== excludeProductId);
  if (!categorySlug) return candidates.slice(0, limit);

  const sameCat = candidates.filter((p) => p.categorySlug === categorySlug);
  const others = candidates.filter((p) => p.categorySlug !== categorySlug);
  return [...sameCat, ...others].slice(0, limit);
}

export const getProductBySlug = cache(
  async (slug: string): Promise<HydratedProduct | null> => {
    const cacheKey = `products:slug:${slug}`;
    const cached = await cacheGet<HydratedProduct>(cacheKey);
    if (cached) return cached;

    const db = getDb();
    const row = db
      .select()
      .from(products)
      .where(eq(products.slug, slug))
      .get();

    if (!row || !row.active) return null;
    const hydrated = hydrateProductList([row])[0] || null;
    if (hydrated) {
      await cacheSet(cacheKey, hydrated, 300);
    }
    return hydrated;
  }
);

export const getProductById = cache(
  async (id: string): Promise<HydratedProduct | null> => {
    const db = getDb();
    const row = db.select().from(products).where(eq(products.id, id)).get();
    if (!row) return null;
    return hydrateProductList([row])[0] || null;
  }
);

export const getActiveShippingMethods = cache(async () => {
  const cached = await cacheGet<Array<typeof shippingMethods.$inferSelect>>(
    "shipping:methods"
  );
  if (cached) return cached;

  const db = getDb();
  const rows = db
    .select()
    .from(shippingMethods)
    .where(eq(shippingMethods.active, true))
    .orderBy(asc(shippingMethods.sortOrder))
    .all();

  await cacheSet("shipping:methods", rows, 300);
  return rows;
});

export async function invalidateCatalogCaches(): Promise<void> {
  await Promise.all([
    cacheInvalidatePrefix("products:"),
    cacheInvalidatePrefix("categories:"),
    cacheInvalidatePrefix("colors:"),
    cacheInvalidatePrefix("shipping:"),
  ]);
}
