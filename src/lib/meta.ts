import crypto from "crypto";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  integrationSecrets,
  metaCampaigns,
  metaPosts,
  products,
} from "@/db/schema";
import { getActiveProducts, invalidateCatalogCaches } from "@/lib/catalog";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";
import { cacheGet, cacheSet, cacheInvalidatePrefix } from "@/lib/redis";
import { getSiteConfig } from "@/lib/settings";

const META_SECRET_KEY = "meta_config";

export interface MetaCredentials {
  graphApiVersion: string;
  appId: string;
  appSecret: string;
  accessToken: string;
  pageId: string;
  instagramBusinessAccountId: string;
  instagramHandle: string;
  adAccountId: string;
  catalogId: string;
  pixelId: string;
  capiTestEventCode: string;
  autoTagProductOnPublish: boolean;
}

export interface MaskedMetaStatus {
  configured: boolean;
  graphApiVersion: string;
  appId: string;
  hasAppSecret: boolean;
  maskedAppSecret: string;
  hasAccessToken: boolean;
  maskedAccessToken: string;
  pageId: string;
  instagramBusinessAccountId: string;
  instagramHandle: string;
  adAccountId: string;
  catalogId: string;
  pixelId: string;
  capiTestEventCode: string;
  autoTagProductOnPublish: boolean;
  capabilities: {
    instagramPublishing: boolean;
    adsManager: boolean;
    commerceCatalog: boolean;
    pixelAndCapi: boolean;
  };
}

const DEFAULT_META_CREDS: MetaCredentials = {
  graphApiVersion: "v21.0",
  appId: "",
  appSecret: "",
  accessToken: "",
  pageId: "",
  instagramBusinessAccountId: "",
  instagramHandle: "ams3d.in",
  adAccountId: "",
  catalogId: "",
  pixelId: "",
  capiTestEventCode: "",
  autoTagProductOnPublish: true,
};

function sanitizeAdAccountId(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  return clean.startsWith("act_") ? clean : `act_${clean}`;
}

export const getMetaCredentials = cache(async (): Promise<MetaCredentials> => {
  try {
    const db = getDb();
    const row = db
      .select()
      .from(integrationSecrets)
      .where(eq(integrationSecrets.key, META_SECRET_KEY))
      .get();

    if (row?.encryptedValue) {
      const parsed = JSON.parse(
        decryptSecret(row.encryptedValue)
      ) as Partial<MetaCredentials>;
      return {
        ...DEFAULT_META_CREDS,
        ...parsed,
        graphApiVersion: parsed.graphApiVersion || "v21.0",
        autoTagProductOnPublish: parsed.autoTagProductOnPublish ?? true,
      };
    }
  } catch {
    // Fallback cleanly to environment variables below
  }

  return {
    graphApiVersion: (process.env.META_GRAPH_VERSION || "v21.0").trim(),
    appId: (process.env.META_APP_ID || "").trim(),
    appSecret: (process.env.META_APP_SECRET || "").trim(),
    accessToken: (process.env.META_ACCESS_TOKEN || "").trim(),
    pageId: (process.env.META_PAGE_ID || "").trim(),
    instagramBusinessAccountId: (
      process.env.META_IG_BUSINESS_ID || ""
    ).trim(),
    instagramHandle: (process.env.META_IG_HANDLE || "ams3d.in").trim(),
    adAccountId: sanitizeAdAccountId(process.env.META_AD_ACCOUNT_ID || ""),
    catalogId: (process.env.META_CATALOG_ID || "").trim(),
    pixelId: (process.env.META_PIXEL_ID || "").trim(),
    capiTestEventCode: (process.env.META_CAPI_TEST_CODE || "").trim(),
    autoTagProductOnPublish: true,
  };
});

const META_PIXEL_CACHE_KEY = "meta:pixel_id:v1";

export const getPublicMetaPixelId = cache(async (): Promise<string> => {
  const cached = await cacheGet<{ pixelId: string }>(META_PIXEL_CACHE_KEY);
  if (cached && typeof cached.pixelId === "string") {
    return cached.pixelId;
  }

  const creds = await getMetaCredentials();
  const clean = (creds.pixelId || "").trim();
  const pixelId = /^\d{6,25}$/.test(clean) ? clean : "";
  await cacheSet(META_PIXEL_CACHE_KEY, { pixelId }, 300);
  return pixelId;
});

export async function getMaskedMetaStatus(): Promise<MaskedMetaStatus> {
  const c = await getMetaCredentials();
  const hasToken = Boolean(c.accessToken);
  const hasIg = Boolean(hasToken && c.instagramBusinessAccountId);
  const hasAds = Boolean(hasToken && c.adAccountId);
  const hasCatalog = Boolean(hasToken && c.catalogId);
  const hasPixel = Boolean(c.pixelId);

  return {
    configured: Boolean(hasToken || hasPixel || c.appId || c.instagramHandle),
    graphApiVersion: c.graphApiVersion || "v21.0",
    appId: c.appId,
    hasAppSecret: Boolean(c.appSecret),
    maskedAppSecret: maskSecret(c.appSecret),
    hasAccessToken: hasToken,
    maskedAccessToken: maskSecret(c.accessToken),
    pageId: c.pageId,
    instagramBusinessAccountId: c.instagramBusinessAccountId,
    instagramHandle: c.instagramHandle,
    adAccountId: c.adAccountId,
    catalogId: c.catalogId,
    pixelId: c.pixelId,
    capiTestEventCode: c.capiTestEventCode,
    autoTagProductOnPublish: c.autoTagProductOnPublish,
    capabilities: {
      instagramPublishing: hasIg,
      adsManager: hasAds,
      commerceCatalog: hasCatalog,
      pixelAndCapi: hasPixel,
    },
  };
}

export async function saveMetaCredentials(
  input: Partial<MetaCredentials>
): Promise<void> {
  const existing = await getMetaCredentials();

  const resolveSecret = (nextVal: string | undefined, prevVal: string) => {
    if (nextVal === undefined) return prevVal;
    const trimmed = nextVal.trim();
    if (trimmed.includes("•") && prevVal) return prevVal;
    return trimmed;
  };

  const merged: MetaCredentials = {
    graphApiVersion:
      (input.graphApiVersion ?? existing.graphApiVersion).trim() || "v21.0",
    appId: (input.appId ?? existing.appId).trim(),
    appSecret: resolveSecret(input.appSecret, existing.appSecret),
    accessToken: resolveSecret(input.accessToken, existing.accessToken),
    pageId: (input.pageId ?? existing.pageId).trim(),
    instagramBusinessAccountId: (
      input.instagramBusinessAccountId ?? existing.instagramBusinessAccountId
    ).trim(),
    instagramHandle: (
      input.instagramHandle ?? existing.instagramHandle
    )
      .replace(/^@/, "")
      .trim(),
    adAccountId: sanitizeAdAccountId(input.adAccountId ?? existing.adAccountId),
    catalogId: (input.catalogId ?? existing.catalogId).trim(),
    pixelId: (input.pixelId ?? existing.pixelId).trim(),
    capiTestEventCode: (
      input.capiTestEventCode ?? existing.capiTestEventCode
    ).trim(),
    autoTagProductOnPublish:
      input.autoTagProductOnPublish ?? existing.autoTagProductOnPublish,
  };

  const db = getDb();
  const encryptedValue = encryptSecret(JSON.stringify(merged));
  const now = new Date();
  db.insert(integrationSecrets)
    .values({
      key: META_SECRET_KEY,
      encryptedValue,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: integrationSecrets.key,
      set: { encryptedValue, updatedAt: now },
    })
    .run();

  await cacheInvalidatePrefix("meta:");
}

export async function clearMetaCredentials(): Promise<void> {
  const db = getDb();
  db.delete(integrationSecrets)
    .where(eq(integrationSecrets.key, META_SECRET_KEY))
    .run();

  await cacheInvalidatePrefix("meta:");
}

async function metaGraphFetch<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: "GET" | "POST" | "DELETE";
    query?: Record<string, string | number | boolean | undefined>;
    body?: Record<string, unknown>;
    creds?: MetaCredentials;
  } = {}
): Promise<T> {
  const creds = options.creds || (await getMetaCredentials());
  if (!creds.accessToken) {
    throw new Error(
      "Meta System User / Page Access Token is not configured yet."
    );
  }

  const version = creds.graphApiVersion || "v21.0";
  const cleanPath = path.replace(/^\/+/, "");
  const url = new URL(`https://graph.facebook.com/${version}/${cleanPath}`);

  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      if (v !== undefined && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
  }
  url.searchParams.set("access_token", creds.accessToken);

  const method = options.method || "GET";
  const res = await fetch(url.toString(), {
    method,
    headers: options.body
      ? { "Content-Type": "application/json" }
      : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; code?: number; type?: string };
  } & T;

  if (!res.ok || data.error) {
    const msg =
      data.error?.message || `Meta Graph API returned HTTP ${res.status}.`;
    throw new Error(msg);
  }

  return data;
}

export async function testMetaConnection() {
  const creds = await getMetaCredentials();
  const checks: Array<{
    surface: string;
    ok: boolean;
    detail: string;
  }> = [];

  if (!creds.accessToken) {
    return {
      ok: false,
      message: "Save a Meta Graph API Access Token first.",
      checks: [
        {
          surface: "Access Token",
          ok: false,
          detail: "Missing System User or Page Access Token.",
        },
        {
          surface: "Meta Pixel",
          ok: Boolean(creds.pixelId),
          detail: creds.pixelId
            ? `Browser Pixel ${creds.pixelId} active on storefront.`
            : "Pixel ID not entered.",
        },
      ],
    };
  }

  if (creds.instagramBusinessAccountId) {
    try {
      const ig = await metaGraphFetch<{
        username?: string;
        followers_count?: number;
        media_count?: number;
      }>(creds.instagramBusinessAccountId, {
        creds,
        query: { fields: "id,username,name,followers_count,media_count" },
      });
      checks.push({
        surface: "Instagram Business",
        ok: true,
        detail: `@${ig.username || creds.instagramHandle} · ${
          ig.followers_count ?? 0
        } followers · ${ig.media_count ?? 0} posts`,
      });
    } catch (err) {
      checks.push({
        surface: "Instagram Business",
        ok: false,
        detail: err instanceof Error ? err.message : "Failed to query IG account.",
      });
    }
  } else {
    checks.push({
      surface: "Instagram Business",
      ok: false,
      detail: "Instagram Business Account ID not configured.",
    });
  }

  if (creds.adAccountId) {
    try {
      const adAcc = await metaGraphFetch<{
        name?: string;
        currency?: string;
        account_status?: number;
      }>(creds.adAccountId, {
        creds,
        query: { fields: "id,name,currency,account_status" },
      });
      checks.push({
        surface: "Meta Ads Account",
        ok: true,
        detail: `${adAcc.name || creds.adAccountId} (${adAcc.currency || "INR"})`,
      });
    } catch (err) {
      checks.push({
        surface: "Meta Ads Account",
        ok: false,
        detail: err instanceof Error ? err.message : "Failed to query Ad Account.",
      });
    }
  }

  if (creds.catalogId) {
    try {
      const cat = await metaGraphFetch<{
        name?: string;
        product_count?: number;
      }>(creds.catalogId, {
        creds,
        query: { fields: "id,name,product_count" },
      });
      checks.push({
        surface: "Commerce Catalog",
        ok: true,
        detail: `${cat.name || creds.catalogId} (${cat.product_count ?? 0} items)`,
      });
    } catch (err) {
      checks.push({
        surface: "Commerce Catalog",
        ok: false,
        detail: err instanceof Error ? err.message : "Failed to query Catalog.",
      });
    }
  }

  checks.push({
    surface: "Pixel & CAPI",
    ok: Boolean(creds.pixelId),
    detail: creds.pixelId
      ? `Pixel ${creds.pixelId} enabled (Browser + Conversions API).`
      : "Pixel ID not configured.",
  });

  const anySuccess = checks.some((c) => c.ok);
  return {
    ok: anySuccess,
    message: anySuccess
      ? "Meta Graph API diagnostics completed."
      : "All Meta API checks failed.",
    checks,
  };
}

function resolveAbsoluteMediaUrl(url: string, siteUrl: string): string {
  const clean = url.trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://")) return clean;
  const base = (siteUrl || "https://ams4printing.com").replace(/\/+$/, "");
  return `${base}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

export async function linkInstagramPostToProduct(opts: {
  productId: string;
  permalink: string;
  igMediaId?: string;
  imageUrl?: string;
  caption?: string;
  igAccountHandle?: string;
  mediaType?: "IMAGE" | "REELS" | "CAROUSEL_ALBUM";
}) {
  const db = getDb();
  const product = db
    .select()
    .from(products)
    .where(eq(products.id, opts.productId))
    .get();
  if (!product) {
    throw new Error("Target product not found.");
  }

  let normalizedUrl = opts.permalink.trim();
  if (
    normalizedUrl &&
    !normalizedUrl.startsWith("http://") &&
    !normalizedUrl.startsWith("https://")
  ) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  const now = new Date();
  db.update(products)
    .set({
      instagramPostUrl: normalizedUrl,
      instagramMediaId: (opts.igMediaId || product.instagramMediaId || "").trim(),
      updatedAt: now,
    })
    .where(eq(products.id, product.id))
    .run();

  if (normalizedUrl || opts.igMediaId) {
    const existingPost = opts.igMediaId
      ? db
          .select()
          .from(metaPosts)
          .where(eq(metaPosts.igMediaId, opts.igMediaId))
          .get()
      : db
          .select()
          .from(metaPosts)
          .where(eq(metaPosts.permalink, normalizedUrl))
          .get();

    if (existingPost) {
      db.update(metaPosts)
        .set({
          productId: product.id,
          permalink: normalizedUrl || existingPost.permalink,
          updatedAt: now,
        })
        .where(eq(metaPosts.id, existingPost.id))
        .run();
    } else {
      const creds = await getMetaCredentials();
      db.insert(metaPosts)
        .values({
          id: crypto.randomUUID(),
          productId: product.id,
          igAccountHandle:
            (opts.igAccountHandle || creds.instagramHandle || "ams3d.in").replace(
              /^@/,
              ""
            ),
          igMediaId: (opts.igMediaId || "").trim(),
          permalink: normalizedUrl,
          mediaType: opts.mediaType || "IMAGE",
          imageUrl: (opts.imageUrl || "").trim(),
          caption: (opts.caption || product.shortDescription || product.name).trim(),
          hashtags: "",
          status: "synced",
          publishedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
  }

  await invalidateCatalogCaches();
  await cacheInvalidatePrefix("meta:");
  return { ok: true, productId: product.id, permalink: normalizedUrl };
}

export async function unlinkInstagramPost(opts: {
  postId?: string;
  productId?: string;
}) {
  const db = getDb();
  const now = new Date();
  if (opts.postId) {
    const post = db
      .select()
      .from(metaPosts)
      .where(eq(metaPosts.id, opts.postId))
      .get();
    if (post?.productId) {
      db.update(products)
        .set({ instagramPostUrl: "", instagramMediaId: "", updatedAt: now })
        .where(eq(products.id, post.productId))
        .run();
    }
    db.update(metaPosts)
      .set({ productId: null, updatedAt: now })
      .where(eq(metaPosts.id, opts.postId))
      .run();
  }
  if (opts.productId) {
    db.update(products)
      .set({ instagramPostUrl: "", instagramMediaId: "", updatedAt: now })
      .where(eq(products.id, opts.productId))
      .run();
  }
  await invalidateCatalogCaches();
  await cacheInvalidatePrefix("meta:");
  return { ok: true };
}

export async function publishInstagramPost(input: {
  productId?: string;
  imageUrl: string;
  mediaType?: "IMAGE" | "REELS";
  caption: string;
  hashtags?: string;
  autoLinkProduct?: boolean;
  attachShoppingTag?: boolean;
}) {
  const creds = await getMetaCredentials();
  if (!creds.accessToken || !creds.instagramBusinessAccountId) {
    throw new Error(
      "Instagram Business Account ID and Meta Access Token must be configured in Credentials before live publishing."
    );
  }

  const config = await getSiteConfig();
  const db = getDb();
  const now = new Date();
  const postId = crypto.randomUUID();
  const mediaType = input.mediaType === "REELS" ? "REELS" : "IMAGE";
  const fullCaption = [input.caption.trim(), input.hashtags?.trim()]
    .filter(Boolean)
    .join("\n\n");
  const absMediaUrl = resolveAbsoluteMediaUrl(input.imageUrl, config.seo.siteUrl);

  if (!absMediaUrl) {
    throw new Error("A public image or video URL is required to publish.");
  }

  const linkedProduct = input.productId
    ? db.select().from(products).where(eq(products.id, input.productId)).get()
    : undefined;

  try {
    const containerBody: Record<string, unknown> = {
      caption: fullCaption,
    };

    if (mediaType === "REELS") {
      containerBody.media_type = "REELS";
      containerBody.video_url = absMediaUrl;
    } else {
      containerBody.image_url = absMediaUrl;
    }

    if (
      input.attachShoppingTag &&
      linkedProduct &&
      (linkedProduct.metaCatalogItemId || linkedProduct.sku)
    ) {
      containerBody.product_tags = [
        {
          product_id: linkedProduct.metaCatalogItemId || linkedProduct.sku,
          x: 0.5,
          y: 0.5,
        },
      ];
    }

    const container = await metaGraphFetch<{ id?: string }>(
      `${creds.instagramBusinessAccountId}/media`,
      {
        method: "POST",
        creds,
        body: containerBody,
      }
    );

    if (!container.id) {
      throw new Error("Meta API did not return a media creation container ID.");
    }

    const published = await metaGraphFetch<{ id?: string }>(
      `${creds.instagramBusinessAccountId}/media_publish`,
      {
        method: "POST",
        creds,
        body: { creation_id: container.id },
      }
    );

    const mediaId = published.id || container.id;
    let permalink = "";
    try {
      const details = await metaGraphFetch<{ permalink?: string }>(mediaId, {
        creds,
        query: { fields: "id,permalink" },
      });
      permalink = details.permalink || "";
    } catch {
      // Permalink fetch may lag briefly right after publish
    }

    db.insert(metaPosts)
      .values({
        id: postId,
        productId: linkedProduct?.id || null,
        igAccountHandle: creds.instagramHandle || "ams3d.in",
        igMediaId: mediaId,
        permalink,
        mediaType,
        imageUrl: input.imageUrl,
        caption: input.caption.trim(),
        hashtags: (input.hashtags || "").trim(),
        status: "published",
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const shouldAutoTag =
      (input.autoLinkProduct ?? creds.autoTagProductOnPublish) &&
      Boolean(linkedProduct) &&
      Boolean(permalink);

    if (shouldAutoTag && linkedProduct) {
      db.update(products)
        .set({
          instagramPostUrl: permalink,
          instagramMediaId: mediaId,
          updatedAt: now,
        })
        .where(eq(products.id, linkedProduct.id))
        .run();
      await invalidateCatalogCaches();
    }
    await cacheInvalidatePrefix("meta:");

    return {
      ok: true,
      postId,
      igMediaId: mediaId,
      permalink,
      taggedProductSlug: shouldAutoTag ? linkedProduct?.slug : undefined,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to publish Instagram post.";
    db.insert(metaPosts)
      .values({
        id: postId,
        productId: linkedProduct?.id || null,
        igAccountHandle: creds.instagramHandle || "ams3d.in",
        igMediaId: "",
        permalink: "",
        mediaType,
        imageUrl: input.imageUrl,
        caption: input.caption.trim(),
        hashtags: (input.hashtags || "").trim(),
        status: "failed",
        errorMessage: message,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    throw err;
  }
}

export async function syncInstagramMedia() {
  const creds = await getMetaCredentials();
  if (!creds.accessToken || !creds.instagramBusinessAccountId) {
    throw new Error(
      "Instagram Business Account ID and Meta Access Token must be configured to sync media."
    );
  }

  const res = await metaGraphFetch<{
    data?: Array<{
      id: string;
      caption?: string;
      media_type?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
      media_url?: string;
      thumbnail_url?: string;
      permalink?: string;
      timestamp?: string;
      like_count?: number;
      comments_count?: number;
    }>;
  }>(`${creds.instagramBusinessAccountId}/media`, {
    creds,
    query: {
      fields:
        "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
      limit: 25,
    },
  });

  const db = getDb();
  const activeProducts = await getActiveProducts();
  const now = new Date();
  let syncedCount = 0;
  let autoMatchedCount = 0;

  for (const item of res.data || []) {
    const caption = item.caption || "";
    const existing = db
      .select()
      .from(metaPosts)
      .where(eq(metaPosts.igMediaId, item.id))
      .get();

    let matchedProductId: string | null = existing?.productId || null;
    if (!matchedProductId && caption) {
      const lower = caption.toLowerCase();
      const hit = activeProducts.find(
        (p) =>
          (p.sku && lower.includes(p.sku.toLowerCase())) ||
          lower.includes(p.name.toLowerCase()) ||
          lower.includes(p.slug.toLowerCase())
      );
      if (hit) {
        matchedProductId = hit.id;
        autoMatchedCount++;
        if (item.permalink && !hit.instagramPostUrl) {
          db.update(products)
            .set({
              instagramPostUrl: item.permalink,
              instagramMediaId: item.id,
              updatedAt: now,
            })
            .where(eq(products.id, hit.id))
            .run();
        }
      }
    }

    const mappedType: "IMAGE" | "REELS" | "CAROUSEL_ALBUM" =
      item.media_type === "VIDEO"
        ? "REELS"
        : item.media_type === "CAROUSEL_ALBUM"
        ? "CAROUSEL_ALBUM"
        : "IMAGE";

    if (existing) {
      db.update(metaPosts)
        .set({
          productId: matchedProductId,
          permalink: item.permalink || existing.permalink,
          mediaType: mappedType,
          imageUrl: item.thumbnail_url || item.media_url || existing.imageUrl,
          caption: caption || existing.caption,
          likesCount: item.like_count ?? existing.likesCount,
          commentsCount: item.comments_count ?? existing.commentsCount,
          updatedAt: now,
        })
        .where(eq(metaPosts.id, existing.id))
        .run();
    } else {
      db.insert(metaPosts)
        .values({
          id: crypto.randomUUID(),
          productId: matchedProductId,
          igAccountHandle: creds.instagramHandle || "ams3d.in",
          igMediaId: item.id,
          permalink: item.permalink || "",
          mediaType: mappedType,
          imageUrl: item.thumbnail_url || item.media_url || "",
          caption,
          hashtags: "",
          status: "synced",
          likesCount: item.like_count ?? 0,
          commentsCount: item.comments_count ?? 0,
          publishedAt: item.timestamp ? new Date(item.timestamp) : now,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
    syncedCount++;
  }

  if (autoMatchedCount > 0) {
    await invalidateCatalogCaches();
  }
  await cacheInvalidatePrefix("meta:");

  return { ok: true, syncedCount, autoMatchedCount };
}

export async function getMediaComments(igMediaId: string) {
  const res = await metaGraphFetch<{
    data?: Array<{
      id: string;
      text: string;
      username?: string;
      timestamp?: string;
      like_count?: number;
    }>;
  }>(`${igMediaId}/comments`, {
    query: { fields: "id,text,username,timestamp,like_count", limit: 30 },
  });
  return res.data || [];
}

export async function replyToInstagramComment(
  commentId: string,
  message: string
) {
  return metaGraphFetch<{ id?: string }>(`${commentId}/replies`, {
    method: "POST",
    body: { message: message.trim() },
  });
}

export async function syncProductsToMetaCatalog() {
  const creds = await getMetaCredentials();
  if (!creds.accessToken || !creds.catalogId) {
    throw new Error(
      "Meta Catalog ID and Access Token must be configured to push catalog items via Graph API."
    );
  }

  const [config, activeProducts] = await Promise.all([
    getSiteConfig(),
    getActiveProducts(),
  ]);
  const siteUrl = (config.seo.siteUrl || "https://ams4printing.com").replace(
    /\/+$/,
    ""
  );
  const currency = config.brand.currencyCode || "INR";

  const requests = activeProducts.map((p) => {
    const retailerId = p.sku || p.id;
    const priceNum = (p.basePricePaise / 100).toFixed(2);
    const imgUrl = p.images[0]?.url
      ? resolveAbsoluteMediaUrl(p.images[0].url, siteUrl)
      : `${siteUrl}/brand/ams3d-logo-light.jpg`;

    return {
      method: "UPDATE",
      retailer_id: retailerId,
      data: {
        name: p.name,
        description:
          p.shortDescription || p.description || `${p.name} custom 3D print`,
        availability: "in stock",
        condition: "new",
        price: `${priceNum} ${currency}`,
        url: `${siteUrl}/products/${p.slug}`,
        image_url: imgUrl,
        brand: config.brand.businessName,
      },
    };
  });

  const result = await metaGraphFetch<{ handles?: string[]; validation_status?: unknown }>(
    `${creds.catalogId}/batch`,
    {
      method: "POST",
      creds,
      body: {
        item_type: "PRODUCT_ITEM",
        requests,
      },
    }
  );

  const db = getDb();
  const now = new Date();
  for (const p of activeProducts) {
    db.update(products)
      .set({
        metaCatalogItemId: p.sku || p.id,
        updatedAt: now,
      })
      .where(eq(products.id, p.id))
      .run();
  }
  await invalidateCatalogCaches();

  return {
    ok: true,
    pushedCount: activeProducts.length,
    handles: result.handles || [],
  };
}

export async function syncMetaCampaigns() {
  const creds = await getMetaCredentials();
  if (!creds.accessToken || !creds.adAccountId) {
    throw new Error(
      "Meta Ad Account ID and Access Token must be configured to sync Ads."
    );
  }

  const res = await metaGraphFetch<{
    data?: Array<{
      id: string;
      name: string;
      objective?: string;
      status?: "PAUSED" | "ACTIVE" | "ARCHIVED";
      daily_budget?: string;
      insights?: {
        data?: Array<{
          impressions?: string;
          clicks?: string;
          spend?: string;
          ctr?: string;
        }>;
      };
    }>;
  }>(`${creds.adAccountId}/campaigns`, {
    creds,
    query: {
      fields:
        "id,name,objective,status,daily_budget,insights{impressions,clicks,spend,ctr}",
      limit: 30,
    },
  });

  const db = getDb();
  const now = new Date();
  let count = 0;

  for (const camp of res.data || []) {
    const insight = camp.insights?.data?.[0];
    const impressions = Number(insight?.impressions || 0);
    const clicks = Number(insight?.clicks || 0);
    const spendPaise = Math.round(Number(insight?.spend || 0) * 100);
    const ctr = Number(insight?.ctr || 0);
    const dailyBudgetPaise = Number(camp.daily_budget || 50000);
    const objective = (
      [
        "OUTCOME_TRAFFIC",
        "OUTCOME_SALES",
        "OUTCOME_ENGAGEMENT",
        "OUTCOME_LEADS",
      ].includes(camp.objective || "")
        ? camp.objective
        : "OUTCOME_TRAFFIC"
    ) as
      | "OUTCOME_TRAFFIC"
      | "OUTCOME_SALES"
      | "OUTCOME_ENGAGEMENT"
      | "OUTCOME_LEADS";
    const status = (
      camp.status === "ACTIVE" || camp.status === "ARCHIVED"
        ? camp.status
        : "PAUSED"
    ) as "PAUSED" | "ACTIVE" | "ARCHIVED";

    const existing = db
      .select()
      .from(metaCampaigns)
      .where(eq(metaCampaigns.metaCampaignId, camp.id))
      .get();

    if (existing) {
      db.update(metaCampaigns)
        .set({
          name: camp.name,
          objective,
          status,
          dailyBudgetPaise,
          impressions,
          clicks,
          spendPaise,
          ctr,
          lastSyncedAt: now,
          updatedAt: now,
        })
        .where(eq(metaCampaigns.id, existing.id))
        .run();
    } else {
      db.insert(metaCampaigns)
        .values({
          id: crypto.randomUUID(),
          metaCampaignId: camp.id,
          name: camp.name,
          objective,
          status,
          dailyBudgetPaise,
          impressions,
          clicks,
          spendPaise,
          ctr,
          lastSyncedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
    count++;
  }

  return { ok: true, syncedCount: count };
}

export async function createMetaAdCampaign(input: {
  name: string;
  objective:
    | "OUTCOME_TRAFFIC"
    | "OUTCOME_SALES"
    | "OUTCOME_ENGAGEMENT"
    | "OUTCOME_LEADS";
  dailyBudgetRupees: number;
  productId?: string;
  targetUrl?: string;
  instagramPermalink?: string;
}) {
  const creds = await getMetaCredentials();
  const db = getDb();
  const now = new Date();
  const dailyBudgetPaise = Math.max(10000, Math.round(input.dailyBudgetRupees * 100));

  let metaCampaignId = "";
  let mode: "live" | "draft" = "draft";

  if (creds.accessToken && creds.adAccountId) {
    const created = await metaGraphFetch<{ id?: string }>(
      `${creds.adAccountId}/campaigns`,
      {
        method: "POST",
        creds,
        body: {
          name: input.name.trim(),
          objective: input.objective,
          status: "PAUSED",
          special_ad_categories: [],
          daily_budget: dailyBudgetPaise,
        },
      }
    );
    metaCampaignId = created.id || "";
    mode = "live";
  }

  const id = crypto.randomUUID();
  db.insert(metaCampaigns)
    .values({
      id,
      metaCampaignId,
      productId: input.productId || null,
      name: input.name.trim(),
      objective: input.objective,
      status: "PAUSED",
      dailyBudgetPaise,
      currency: "INR",
      targetUrl: (input.targetUrl || "").trim(),
      instagramPermalink: (input.instagramPermalink || "").trim(),
      lastSyncedAt: mode === "live" ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return { ok: true, id, metaCampaignId, mode, status: "PAUSED" };
}

export async function updateMetaCampaignStatus(
  id: string,
  status: "ACTIVE" | "PAUSED" | "ARCHIVED"
) {
  const db = getDb();
  const row = db
    .select()
    .from(metaCampaigns)
    .where(eq(metaCampaigns.id, id))
    .get();
  if (!row) {
    throw new Error("Campaign not found.");
  }

  const creds = await getMetaCredentials();
  if (row.metaCampaignId && creds.accessToken) {
    await metaGraphFetch(row.metaCampaignId, {
      method: "POST",
      creds,
      body: { status },
    });
  }

  db.update(metaCampaigns)
    .set({ status, updatedAt: new Date() })
    .where(eq(metaCampaigns.id, id))
    .run();

  return { ok: true, id, status };
}

function sha256Lower(value: string): string {
  return crypto
    .createHash("sha256")
    .update(value.trim().toLowerCase())
    .digest("hex");
}

export async function sendMetaConversionEvent(input: {
  eventName: "Purchase" | "InitiateCheckout" | "AddToCart" | "ViewContent" | "PageView";
  eventId: string;
  eventSourceUrl?: string;
  userData?: {
    email?: string;
    phone?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    clientIp?: string;
    userAgent?: string;
  };
  customData?: {
    currency?: string;
    value?: number;
    contentIds?: string[];
    numItems?: number;
  };
}) {
  const creds = await getMetaCredentials();
  if (!creds.pixelId || !creds.accessToken) {
    return { sent: false, reason: "Meta Pixel or Access Token not configured." };
  }

  const u = input.userData || {};
  const hashedUserData: Record<string, unknown> = {};
  if (u.email) hashedUserData.em = [sha256Lower(u.email)];
  if (u.phone) {
    const cleanPhone = u.phone.replace(/[^\d]/g, "");
    if (cleanPhone) hashedUserData.ph = [sha256Lower(cleanPhone)];
  }
  if (u.city) hashedUserData.ct = [sha256Lower(u.city.replace(/\s+/g, ""))];
  if (u.state) hashedUserData.st = [sha256Lower(u.state.replace(/\s+/g, ""))];
  if (u.pincode) hashedUserData.zp = [sha256Lower(u.pincode)];
  if (u.country) hashedUserData.country = [sha256Lower("in")];
  if (u.clientIp) hashedUserData.client_ip_address = u.clientIp;
  if (u.userAgent) hashedUserData.client_user_agent = u.userAgent;

  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: input.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.eventId,
        action_source: "website",
        ...(input.eventSourceUrl
          ? { event_source_url: input.eventSourceUrl }
          : {}),
        user_data: hashedUserData,
        ...(input.customData
          ? {
              custom_data: {
                currency: input.customData.currency || "INR",
                ...(input.customData.value !== undefined
                  ? { value: input.customData.value }
                  : {}),
                ...(input.customData.contentIds
                  ? { content_ids: input.customData.contentIds }
                  : {}),
                ...(input.customData.numItems !== undefined
                  ? { num_items: input.customData.numItems }
                  : {}),
                content_type: "product",
              },
            }
          : {}),
      },
    ],
  };

  if (creds.capiTestEventCode) {
    payload.test_event_code = creds.capiTestEventCode;
  }

  const res = await metaGraphFetch<{ events_received?: number }>(
    `${creds.pixelId}/events`,
    {
      method: "POST",
      creds,
      body: payload,
    }
  );

  return { sent: true, eventsReceived: res.events_received ?? 1 };
}

export interface PublicInstagramPost {
  id: string;
  igAccountHandle: string;
  permalink: string;
  mediaType: "IMAGE" | "REELS" | "CAROUSEL_ALBUM";
  imageUrl: string;
  caption: string;
  hashtags: string;
  likesCount: number;
  commentsCount: number;
  publishedAt: string | null;
  productId: string | null;
  productName: string;
  productSlug: string;
  productPricePaise: number;
  productImageUrl: string;
}

export interface PublicInstagramShowcase {
  posts: PublicInstagramPost[];
  isFallback: boolean;
}

const PUBLIC_IG_FEED_CACHE_KEY = "meta:public_feed:v1";

export const getPublicInstagramShowcase = cache(
  async (limit = 12): Promise<PublicInstagramShowcase> => {
    const cached = await cacheGet<PublicInstagramShowcase>(PUBLIC_IG_FEED_CACHE_KEY);
    if (cached && Array.isArray(cached.posts)) {
      return {
        isFallback: cached.isFallback,
        posts: cached.posts.slice(0, limit),
      };
    }

    const db = getDb();
    const [config, activeProducts, rawPosts] = await Promise.all([
      getSiteConfig(),
      getActiveProducts(),
      Promise.resolve(
        db
          .select()
          .from(metaPosts)
          .orderBy(desc(metaPosts.publishedAt), desc(metaPosts.createdAt))
          .all()
      ),
    ]);

    const prodMap = new Map(activeProducts.map((p) => [p.id, p]));
    const handles = (
      config.contact.instagramHandles && config.contact.instagramHandles.length > 0
        ? config.contact.instagramHandles
        : ["ams3d.in"]
    ).map((h) => h.replace(/^@/, "").trim()).filter(Boolean);
    const defaultHandle = handles[0] || "ams3d.in";

    const curatedPosts: PublicInstagramPost[] = [];
    for (const post of rawPosts) {
      if (post.status !== "published" && post.status !== "synced") continue;
      const prod = post.productId ? prodMap.get(post.productId) : undefined;
      const resolvedImage =
        (post.imageUrl || "").trim() || prod?.images[0]?.url || "";
      if (!resolvedImage) continue;

      const handle =
        (post.igAccountHandle || "").replace(/^@/, "").trim() || defaultHandle;
      const fallbackPermalink = `https://instagram.com/${handle}`;

      curatedPosts.push({
        id: post.id,
        igAccountHandle: handle,
        permalink: (post.permalink || "").trim() || fallbackPermalink,
        mediaType: post.mediaType || "IMAGE",
        imageUrl: resolvedImage,
        caption:
          (post.caption || "").trim() ||
          prod?.shortDescription ||
          prod?.name ||
          "",
        hashtags: (post.hashtags || "").trim(),
        likesCount: Number(post.likesCount || 0),
        commentsCount: Number(post.commentsCount || 0),
        publishedAt:
          post.publishedAt instanceof Date
            ? post.publishedAt.toISOString()
            : null,
        productId: prod?.id || post.productId || null,
        productName: prod?.name || "",
        productSlug: prod?.slug || "",
        productPricePaise: prod?.basePricePaise || 0,
        productImageUrl: prod?.images[0]?.url || "",
      });
    }

    let payload: PublicInstagramShowcase;
    if (curatedPosts.length > 0) {
      payload = {
        isFallback: false,
        posts: curatedPosts.slice(0, 24),
      };
    } else {
      const showcaseProducts = activeProducts
        .filter((p) => p.images.length > 0)
        .slice(0, 6);
      payload = {
        isFallback: true,
        posts: showcaseProducts.map((p, idx) => {
          const handle = handles[idx % Math.max(1, handles.length)] || "ams3d.in";
          return {
            id: `studio-showcase-${p.id}`,
            igAccountHandle: handle,
            permalink:
              (p.instagramPostUrl || "").trim() ||
              `https://instagram.com/${handle}`,
            mediaType: "IMAGE",
            imageUrl: p.images[0].url,
            caption: p.shortDescription || p.name,
            hashtags: "",
            likesCount: 0,
            commentsCount: 0,
            publishedAt: null,
            productId: p.id,
            productName: p.name,
            productSlug: p.slug,
            productPricePaise: p.basePricePaise,
            productImageUrl: p.images[0].url,
          };
        }),
      };
    }

    await cacheSet(PUBLIC_IG_FEED_CACHE_KEY, payload, 180);
    return {
      isFallback: payload.isFallback,
      posts: payload.posts.slice(0, limit),
    };
  }
);

export async function listMetaPostsAndCampaigns() {
  const db = getDb();
  const [posts, campaigns, allProducts] = await Promise.all([
    db.select().from(metaPosts).orderBy(desc(metaPosts.createdAt)).all(),
    db.select().from(metaCampaigns).orderBy(desc(metaCampaigns.createdAt)).all(),
    getActiveProducts(),
  ]);

  const prodMap = new Map(allProducts.map((p) => [p.id, p]));

  return {
    posts: posts.map((post) => {
      const prod = post.productId ? prodMap.get(post.productId) : undefined;
      return {
        ...post,
        productName: prod?.name || "",
        productSlug: prod?.slug || "",
        productSku: prod?.sku || "",
      };
    }),
    campaigns: campaigns.map((c) => {
      const prod = c.productId ? prodMap.get(c.productId) : undefined;
      return {
        ...c,
        productName: prod?.name || "",
        productSlug: prod?.slug || "",
      };
    }),
  };
}
