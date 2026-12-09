import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

const CURRENT_SCHEMA_VERSION = 3;

const globalForDb = globalThis as unknown as {
  __ams3dSqlite?: Database.Database;
  __ams3dDb?: BetterSQLite3Database<typeof schema>;
  __ams3dInitialized?: boolean;
  __ams3dSchemaVersion?: number;
};

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH || "./data/ams3d.db";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

function initializeTables(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integration_secrets (
      key TEXT PRIMARY KEY,
      encrypted_value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS filament_colors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      hex TEXT NOT NULL,
      material_type TEXT NOT NULL DEFAULT 'PLA+',
      finish TEXT NOT NULL DEFAULT 'matte',
      surcharge_paise INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      short_description TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      base_price_paise INTEGER NOT NULL,
      compare_at_price_paise INTEGER,
      sku TEXT NOT NULL DEFAULT '',
      lead_time_days INTEGER NOT NULL DEFAULT 3,
      weight_grams INTEGER NOT NULL DEFAULT 150,
      is_customizable INTEGER NOT NULL DEFAULT 1,
      show_3d_preview INTEGER NOT NULL DEFAULT 0,
      is_cultural INTEGER NOT NULL DEFAULT 0,
      cultural_tradition TEXT NOT NULL DEFAULT '',
      preview_preset TEXT NOT NULL DEFAULT 'nameplate',
      featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      instagram_post_url TEXT NOT NULL DEFAULT '',
      instagram_media_id TEXT NOT NULL DEFAULT '',
      meta_catalog_item_id TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      alt TEXT NOT NULL DEFAULT '',
      color_id TEXT REFERENCES filament_colors(id) ON DELETE SET NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id);

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      price_delta_paise INTEGER NOT NULL DEFAULT 0,
      dimensions_mm TEXT NOT NULL DEFAULT '',
      weight_grams INTEGER NOT NULL DEFAULT 150,
      in_stock INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id);

    CREATE TABLE IF NOT EXISTS product_custom_options (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      field_key TEXT NOT NULL,
      label TEXT NOT NULL,
      field_type TEXT NOT NULL,
      required INTEGER NOT NULL DEFAULT 0,
      placeholder TEXT NOT NULL DEFAULT '',
      help_text TEXT NOT NULL DEFAULT '',
      max_length INTEGER,
      price_delta_paise INTEGER NOT NULL DEFAULT 0,
      choices_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_product_custom_options_product ON product_custom_options(product_id);

    CREATE TABLE IF NOT EXISTS product_colors (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color_id TEXT NOT NULL REFERENCES filament_colors(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_product_color_unique ON product_colors(product_id, color_id);

    CREATE TABLE IF NOT EXISTS shipping_methods (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      rate_paise INTEGER NOT NULL DEFAULT 0,
      free_above_paise INTEGER,
      min_days INTEGER NOT NULL DEFAULT 3,
      max_days INTEGER NOT NULL DEFAULT 5,
      is_pickup INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS serviceable_pincodes (
      id TEXT PRIMARY KEY,
      pattern TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      zone TEXT NOT NULL DEFAULT 'National',
      extra_fee_paise INTEGER NOT NULL DEFAULT 0,
      eta_days_override INTEGER,
      cod_available INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_pincodes_pattern ON serviceable_pincodes(pattern);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      address_line1 TEXT NOT NULL,
      address_line2 TEXT NOT NULL DEFAULT '',
      landmark TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      lat REAL,
      lng REAL,
      formatted_map_address TEXT NOT NULL DEFAULT '',
      shipping_method_id TEXT,
      shipping_method_name TEXT NOT NULL,
      shipping_cost_paise INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT NOT NULL DEFAULT '',
      discount_paise INTEGER NOT NULL DEFAULT 0,
      microsite_id TEXT NOT NULL DEFAULT '',
      source_host TEXT NOT NULL DEFAULT '',
      subtotal_paise INTEGER NOT NULL,
      total_paise INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cod',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'new',
      tracking_number TEXT NOT NULL DEFAULT '',
      tracking_url TEXT NOT NULL DEFAULT '',
      customer_notes TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT,
      product_name TEXT NOT NULL,
      variant_id TEXT,
      variant_name TEXT NOT NULL DEFAULT '',
      color_id TEXT,
      color_name TEXT NOT NULL DEFAULT '',
      color_hex TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price_paise INTEGER NOT NULL,
      line_total_paise INTEGER NOT NULL,
      customizations_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS custom_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      project_title TEXT NOT NULL,
      description TEXT NOT NULL,
      preferred_material TEXT NOT NULL DEFAULT '',
      preferred_color TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      reference_file_url TEXT NOT NULL DEFAULT '',
      pincode TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      url TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      provider TEXT NOT NULL DEFAULT 'local',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meta_posts (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      ig_account_handle TEXT NOT NULL DEFAULT '',
      ig_media_id TEXT NOT NULL DEFAULT '',
      permalink TEXT NOT NULL DEFAULT '',
      media_type TEXT NOT NULL DEFAULT 'IMAGE',
      image_url TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      hashtags TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      saved INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      published_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_meta_posts_product ON meta_posts(product_id);

    CREATE TABLE IF NOT EXISTS meta_campaigns (
      id TEXT PRIMARY KEY,
      meta_campaign_id TEXT NOT NULL DEFAULT '',
      meta_adset_id TEXT NOT NULL DEFAULT '',
      meta_ad_id TEXT NOT NULL DEFAULT '',
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      objective TEXT NOT NULL DEFAULT 'OUTCOME_TRAFFIC',
      status TEXT NOT NULL DEFAULT 'PAUSED',
      daily_budget_paise INTEGER NOT NULL DEFAULT 50000,
      currency TEXT NOT NULL DEFAULT 'INR',
      target_url TEXT NOT NULL DEFAULT '',
      instagram_permalink TEXT NOT NULL DEFAULT '',
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      spend_paise INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      last_synced_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_meta_campaigns_product ON meta_campaigns(product_id);

    CREATE TABLE IF NOT EXISTS announcement_banners (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      badge TEXT NOT NULL DEFAULT '',
      coupon_code TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT '',
      cta_url TEXT NOT NULL DEFAULT '',
      placement TEXT NOT NULL DEFAULT 'top_bar',
      tone TEXT NOT NULL DEFAULT 'dark',
      bg_color TEXT NOT NULL DEFAULT '#141413',
      text_color TEXT NOT NULL DEFAULT '#FFFFFF',
      starts_at INTEGER,
      ends_at INTEGER,
      show_countdown INTEGER NOT NULL DEFAULT 0,
      dismissible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value INTEGER NOT NULL DEFAULT 10,
      max_discount_paise INTEGER,
      min_order_paise INTEGER NOT NULL DEFAULT 0,
      starts_at INTEGER,
      ends_at INTEGER,
      max_total_uses INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      max_uses_per_user INTEGER,
      first_order_only INTEGER NOT NULL DEFAULT 0,
      cultural_only INTEGER NOT NULL DEFAULT 0,
      applicable_category_ids_json TEXT NOT NULL DEFAULT '[]',
      applicable_product_ids_json TEXT NOT NULL DEFAULT '[]',
      auto_apply INTEGER NOT NULL DEFAULT 0,
      show_in_checkout INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
      id TEXT PRIMARY KEY,
      coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      coupon_code TEXT NOT NULL,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      order_number TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      discount_paise INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_email ON coupon_redemptions(coupon_id, customer_email);
    CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_phone ON coupon_redemptions(coupon_id, customer_phone);

    CREATE TABLE IF NOT EXISTS product_microsites (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      subdomain TEXT NOT NULL UNIQUE,
      custom_domain TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      eyebrow TEXT NOT NULL DEFAULT '',
      hero_headline TEXT NOT NULL DEFAULT '',
      hero_subheadline TEXT NOT NULL DEFAULT '',
      hero_image_url TEXT NOT NULL DEFAULT '',
      story_heading TEXT NOT NULL DEFAULT '',
      story_body TEXT NOT NULL DEFAULT '',
      highlights_json TEXT NOT NULL DEFAULT '[]',
      testimonials_json TEXT NOT NULL DEFAULT '[]',
      faqs_json TEXT NOT NULL DEFAULT '[]',
      theme_accent TEXT NOT NULL DEFAULT '#EA5B0C',
      theme_bg TEXT NOT NULL DEFAULT '#F6F4EF',
      theme_surface_dark TEXT NOT NULL DEFAULT '#141413',
      promo_banner_text TEXT NOT NULL DEFAULT '',
      promo_badge TEXT NOT NULL DEFAULT '',
      promo_coupon_code TEXT NOT NULL DEFAULT '',
      promo_ends_at INTEGER,
      whatsapp_prefill TEXT NOT NULL DEFAULT '',
      show_main_store_link INTEGER NOT NULL DEFAULT 1,
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      last_domain_check_json TEXT NOT NULL DEFAULT '',
      last_domain_checked_at INTEGER,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_microsites_subdomain ON product_microsites(subdomain);
    CREATE INDEX IF NOT EXISTS idx_microsites_custom_domain ON product_microsites(custom_domain);
    CREATE INDEX IF NOT EXISTS idx_microsites_product ON product_microsites(product_id);

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      host TEXT NOT NULL DEFAULT '',
      microsite_id TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL,
      product_id TEXT NOT NULL DEFAULT '',
      order_id TEXT NOT NULL DEFAULT '',
      revenue_paise INTEGER NOT NULL DEFAULT 0,
      session_id TEXT NOT NULL DEFAULT '',
      visitor_hash TEXT NOT NULL DEFAULT '',
      referrer_domain TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'desktop',
      browser TEXT NOT NULL DEFAULT '',
      os TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_host_created ON analytics_events(host, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_microsite_created ON analytics_events(microsite_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_product_created ON analytics_events(product_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_session_created ON analytics_events(session_id, created_at);
  `);
}

function ensureSchemaUpToDate(sqlite: Database.Database) {
  initializeTables(sqlite);
  const cols = sqlite.pragma("table_info(products)") as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("show_3d_preview")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN show_3d_preview INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!colNames.has("is_cultural")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN is_cultural INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!colNames.has("instagram_post_url")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN instagram_post_url TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!colNames.has("instagram_media_id")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN instagram_media_id TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!colNames.has("meta_catalog_item_id")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN meta_catalog_item_id TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!colNames.has("cultural_tradition")) {
    sqlite.exec(
      "ALTER TABLE products ADD COLUMN cultural_tradition TEXT NOT NULL DEFAULT '';"
    );
  }

  const orderCols = sqlite.pragma("table_info(orders)") as Array<{ name: string }>;
  const orderColNames = new Set(orderCols.map((c) => c.name));
  if (!orderColNames.has("coupon_code")) {
    sqlite.exec(
      "ALTER TABLE orders ADD COLUMN coupon_code TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!orderColNames.has("discount_paise")) {
    sqlite.exec(
      "ALTER TABLE orders ADD COLUMN discount_paise INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!orderColNames.has("microsite_id")) {
    sqlite.exec(
      "ALTER TABLE orders ADD COLUMN microsite_id TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!orderColNames.has("source_host")) {
    sqlite.exec(
      "ALTER TABLE orders ADD COLUMN source_host TEXT NOT NULL DEFAULT '';"
    );
  }
  globalForDb.__ams3dInitialized = true;
  globalForDb.__ams3dSchemaVersion = CURRENT_SCHEMA_VERSION;
}

export function getSqlite(): Database.Database {
  if (globalForDb.__ams3dSqlite) {
    if (globalForDb.__ams3dSchemaVersion !== CURRENT_SCHEMA_VERSION) {
      ensureSchemaUpToDate(globalForDb.__ams3dSqlite);
    }
    return globalForDb.__ams3dSqlite;
  }

  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("temp_store = MEMORY");
  sqlite.pragma("cache_size = -16000");
  sqlite.pragma("mmap_size = 134217728");
  sqlite.pragma("wal_autocheckpoint = 1000");

  if (globalForDb.__ams3dSchemaVersion !== CURRENT_SCHEMA_VERSION) {
    ensureSchemaUpToDate(sqlite);
  }

  globalForDb.__ams3dSqlite = sqlite;
  return sqlite;
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (globalForDb.__ams3dDb) {
    return globalForDb.__ams3dDb;
  }
  const sqlite = getSqlite();
  const db = drizzle(sqlite, { schema });
  globalForDb.__ams3dDb = db;
  return db;
}

export function getSqliteHealth() {
  const sqlite = getSqlite();
  const journalMode = sqlite.pragma("journal_mode", { simple: true }) as string;
  const pageSize = sqlite.pragma("page_size", { simple: true }) as number;
  const pageCount = sqlite.pragma("page_count", { simple: true }) as number;
  const dbPath = resolveDbPath();
  const walPath = `${dbPath}-wal`;
  const walBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;

  return {
    journalMode: String(journalMode).toUpperCase(),
    dbSizeBytes: pageSize * pageCount,
    walSizeBytes: walBytes,
    dbPath,
  };
}
