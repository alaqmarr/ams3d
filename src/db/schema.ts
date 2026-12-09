import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["super_admin", "admin"] })
    .notNull()
    .default("admin"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const siteSettings = sqliteTable("site_settings", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const integrationSecrets = sqliteTable("integration_secrets", {
  key: text("key").primaryKey(),
  encryptedValue: text("encrypted_value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  imageUrl: text("image_url").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const filamentColors = sqliteTable("filament_colors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  materialType: text("material_type").notNull().default("PLA+"),
  finish: text("finish", { enum: ["matte", "silk", "glossy", "metallic"] })
    .notNull()
    .default("matte"),
  surchargePaise: integer("surcharge_paise").notNull().default(0),
  inStock: integer("in_stock", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const products = sqliteTable(
  "products",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    basePricePaise: integer("base_price_paise").notNull(),
    compareAtPricePaise: integer("compare_at_price_paise"),
    sku: text("sku").notNull().default(""),
    leadTimeDays: integer("lead_time_days").notNull().default(3),
    weightGrams: integer("weight_grams").notNull().default(150),
    isCustomizable: integer("is_customizable", { mode: "boolean" })
      .notNull()
      .default(true),
    show3dPreview: integer("show_3d_preview", { mode: "boolean" })
      .notNull()
      .default(false),
    isCultural: integer("is_cultural", { mode: "boolean" })
      .notNull()
      .default(false),
    culturalTradition: text("cultural_tradition").notNull().default(""),
    previewPreset: text("preview_preset", {
      enum: ["nameplate", "keychain", "stand", "lamp", "planter", "general"],
    })
      .notNull()
      .default("nameplate"),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    instagramPostUrl: text("instagram_post_url").notNull().default(""),
    instagramMediaId: text("instagram_media_id").notNull().default(""),
    metaCatalogItemId: text("meta_catalog_item_id").notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_products_category").on(table.categoryId)]
);

export const productImages = sqliteTable(
  "product_images",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    colorId: text("color_id").references(() => filamentColors.id, {
      onDelete: "set null",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_product_images_product").on(table.productId)]
);

export const productVariants = sqliteTable(
  "product_variants",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sku: text("sku").notNull().default(""),
    priceDeltaPaise: integer("price_delta_paise").notNull().default(0),
    dimensionsMm: text("dimensions_mm").notNull().default(""),
    weightGrams: integer("weight_grams").notNull().default(150),
    inStock: integer("in_stock", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_product_variants_product").on(table.productId)]
);

export const productCustomOptions = sqliteTable(
  "product_custom_options",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    fieldKey: text("field_key").notNull(),
    label: text("label").notNull(),
    fieldType: text("field_type", {
      enum: [
        "text",
        "textarea",
        "select",
        "radio",
        "color_picker",
        "font_picker",
        "file_upload",
        "checkbox",
        "number",
      ],
    }).notNull(),
    required: integer("required", { mode: "boolean" }).notNull().default(false),
    placeholder: text("placeholder").notNull().default(""),
    helpText: text("help_text").notNull().default(""),
    maxLength: integer("max_length"),
    priceDeltaPaise: integer("price_delta_paise").notNull().default(0),
    choicesJson: text("choices_json").notNull().default("[]"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_product_custom_options_product").on(table.productId)]
);

export const productColors = sqliteTable(
  "product_colors",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    colorId: text("color_id")
      .notNull()
      .references(() => filamentColors.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("idx_product_color_unique").on(table.productId, table.colorId),
  ]
);

export const shippingMethods = sqliteTable("shipping_methods", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  description: text("description").notNull().default(""),
  ratePaise: integer("rate_paise").notNull().default(0),
  freeAbovePaise: integer("free_above_paise"),
  minDays: integer("min_days").notNull().default(3),
  maxDays: integer("max_days").notNull().default(5),
  isPickup: integer("is_pickup", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const serviceablePincodes = sqliteTable(
  "serviceable_pincodes",
  {
    id: text("id").primaryKey(),
    pattern: text("pattern").notNull().unique(),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    zone: text("zone").notNull().default("National"),
    extraFeePaise: integer("extra_fee_paise").notNull().default(0),
    etaDaysOverride: integer("eta_days_override"),
    codAvailable: integer("cod_available", { mode: "boolean" })
      .notNull()
      .default(true),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
  },
  (table) => [index("idx_pincodes_pattern").on(table.pattern)]
);

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    orderNumber: text("order_number").notNull().unique(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2").notNull().default(""),
    landmark: text("landmark").notNull().default(""),
    city: text("city").notNull(),
    state: text("state").notNull(),
    pincode: text("pincode").notNull(),
    country: text("country").notNull().default("India"),
    lat: real("lat"),
    lng: real("lng"),
    formattedMapAddress: text("formatted_map_address").notNull().default(""),
    shippingMethodId: text("shipping_method_id"),
    shippingMethodName: text("shipping_method_name").notNull(),
    shippingCostPaise: integer("shipping_cost_paise").notNull().default(0),
    couponCode: text("coupon_code").notNull().default(""),
    discountPaise: integer("discount_paise").notNull().default(0),
    micrositeId: text("microsite_id").notNull().default(""),
    sourceHost: text("source_host").notNull().default(""),
    subtotalPaise: integer("subtotal_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    paymentMethod: text("payment_method", { enum: ["cod", "upi_manual"] })
      .notNull()
      .default("cod"),
    paymentStatus: text("payment_status", {
      enum: ["pending", "paid", "refunded"],
    })
      .notNull()
      .default("pending"),
    status: text("status", {
      enum: [
        "new",
        "design_review",
        "printing",
        "quality_check",
        "shipped",
        "delivered",
        "cancelled",
      ],
    })
      .notNull()
      .default("new"),
    trackingNumber: text("tracking_number").notNull().default(""),
    trackingUrl: text("tracking_url").notNull().default(""),
    customerNotes: text("customer_notes").notNull().default(""),
    adminNotes: text("admin_notes").notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_orders_number").on(table.orderNumber),
    index("idx_orders_created").on(table.createdAt),
  ]
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id"),
    productName: text("product_name").notNull(),
    variantId: text("variant_id"),
    variantName: text("variant_name").notNull().default(""),
    colorId: text("color_id"),
    colorName: text("color_name").notNull().default(""),
    colorHex: text("color_hex").notNull().default(""),
    quantity: integer("quantity").notNull(),
    unitPricePaise: integer("unit_price_paise").notNull(),
    lineTotalPaise: integer("line_total_paise").notNull(),
    customizationsJson: text("customizations_json").notNull().default("{}"),
  },
  (table) => [index("idx_order_items_order").on(table.orderId)]
);

export const customInquiries = sqliteTable("custom_inquiries", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  projectTitle: text("project_title").notNull(),
  description: text("description").notNull(),
  preferredMaterial: text("preferred_material").notNull().default(""),
  preferredColor: text("preferred_color").notNull().default(""),
  quantity: integer("quantity").notNull().default(1),
  referenceFileUrl: text("reference_file_url").notNull().default(""),
  pincode: text("pincode").notNull().default(""),
  status: text("status", { enum: ["new", "quoted", "accepted", "archived"] })
    .notNull()
    .default("new"),
  adminNotes: text("admin_notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const mediaAssets = sqliteTable("media_assets", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  url: text("url").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  provider: text("provider", { enum: ["r2", "local"] })
    .notNull()
    .default("local"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const metaPosts = sqliteTable(
  "meta_posts",
  {
    id: text("id").primaryKey(),
    productId: text("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    igAccountHandle: text("ig_account_handle").notNull().default(""),
    igMediaId: text("ig_media_id").notNull().default(""),
    permalink: text("permalink").notNull().default(""),
    mediaType: text("media_type", {
      enum: ["IMAGE", "REELS", "CAROUSEL_ALBUM"],
    })
      .notNull()
      .default("IMAGE"),
    imageUrl: text("image_url").notNull().default(""),
    caption: text("caption").notNull().default(""),
    hashtags: text("hashtags").notNull().default(""),
    status: text("status", {
      enum: ["draft", "published", "synced", "failed"],
    })
      .notNull()
      .default("draft"),
    likesCount: integer("likes_count").notNull().default(0),
    commentsCount: integer("comments_count").notNull().default(0),
    impressions: integer("impressions").notNull().default(0),
    reach: integer("reach").notNull().default(0),
    saved: integer("saved").notNull().default(0),
    errorMessage: text("error_message").notNull().default(""),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_meta_posts_product").on(table.productId)]
);

export const metaCampaigns = sqliteTable(
  "meta_campaigns",
  {
    id: text("id").primaryKey(),
    metaCampaignId: text("meta_campaign_id").notNull().default(""),
    metaAdsetId: text("meta_adset_id").notNull().default(""),
    metaAdId: text("meta_ad_id").notNull().default(""),
    productId: text("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    objective: text("objective", {
      enum: [
        "OUTCOME_TRAFFIC",
        "OUTCOME_SALES",
        "OUTCOME_ENGAGEMENT",
        "OUTCOME_LEADS",
      ],
    })
      .notNull()
      .default("OUTCOME_TRAFFIC"),
    status: text("status", { enum: ["PAUSED", "ACTIVE", "ARCHIVED"] })
      .notNull()
      .default("PAUSED"),
    dailyBudgetPaise: integer("daily_budget_paise").notNull().default(50000),
    currency: text("currency").notNull().default("INR"),
    targetUrl: text("target_url").notNull().default(""),
    instagramPermalink: text("instagram_permalink").notNull().default(""),
    impressions: integer("impressions").notNull().default(0),
    clicks: integer("clicks").notNull().default(0),
    spendPaise: integer("spend_paise").notNull().default(0),
    ctr: real("ctr").notNull().default(0),
    lastSyncedAt: integer("last_synced_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_meta_campaigns_product").on(table.productId)]
);

export const announcementBanners = sqliteTable("announcement_banners", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  badge: text("badge").notNull().default(""),
  couponCode: text("coupon_code").notNull().default(""),
  ctaLabel: text("cta_label").notNull().default(""),
  ctaUrl: text("cta_url").notNull().default(""),
  placement: text("placement", {
    enum: ["top_bar", "hero_strip", "checkout_notice"],
  })
    .notNull()
    .default("top_bar"),
  tone: text("tone", {
    enum: ["dark", "accent", "emerald", "gold", "custom"],
  })
    .notNull()
    .default("dark"),
  bgColor: text("bg_color").notNull().default("#141413"),
  textColor: text("text_color").notNull().default("#FFFFFF"),
  startsAt: integer("starts_at", { mode: "timestamp" }),
  endsAt: integer("ends_at", { mode: "timestamp" }),
  showCountdown: integer("show_countdown", { mode: "boolean" })
    .notNull()
    .default(false),
  dismissible: integer("dismissible", { mode: "boolean" })
    .notNull()
    .default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const coupons = sqliteTable("coupons", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  discountType: text("discount_type", {
    enum: ["percent", "fixed", "free_shipping"],
  })
    .notNull()
    .default("percent"),
  discountValue: integer("discount_value").notNull().default(10),
  maxDiscountPaise: integer("max_discount_paise"),
  minOrderPaise: integer("min_order_paise").notNull().default(0),
  startsAt: integer("starts_at", { mode: "timestamp" }),
  endsAt: integer("ends_at", { mode: "timestamp" }),
  maxTotalUses: integer("max_total_uses"),
  usedCount: integer("used_count").notNull().default(0),
  maxUsesPerUser: integer("max_uses_per_user"),
  firstOrderOnly: integer("first_order_only", { mode: "boolean" })
    .notNull()
    .default(false),
  culturalOnly: integer("cultural_only", { mode: "boolean" })
    .notNull()
    .default(false),
  applicableCategoryIdsJson: text("applicable_category_ids_json")
    .notNull()
    .default("[]"),
  applicableProductIdsJson: text("applicable_product_ids_json")
    .notNull()
    .default("[]"),
  autoApply: integer("auto_apply", { mode: "boolean" })
    .notNull()
    .default(false),
  showInCheckout: integer("show_in_checkout", { mode: "boolean" })
    .notNull()
    .default(true),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const couponRedemptions = sqliteTable(
  "coupon_redemptions",
  {
    id: text("id").primaryKey(),
    couponId: text("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "cascade" }),
    couponCode: text("coupon_code").notNull(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull(),
    customerEmail: text("customer_email").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    discountPaise: integer("discount_paise").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_coupon_redemptions_coupon").on(table.couponId),
    index("idx_coupon_redemptions_email").on(table.couponId, table.customerEmail),
    index("idx_coupon_redemptions_phone").on(table.couponId, table.customerPhone),
  ]
);

export const productMicrosites = sqliteTable(
  "product_microsites",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    subdomain: text("subdomain").notNull().unique(),
    customDomain: text("custom_domain").notNull().default(""),
    title: text("title").notNull().default(""),
    eyebrow: text("eyebrow").notNull().default(""),
    heroHeadline: text("hero_headline").notNull().default(""),
    heroSubheadline: text("hero_subheadline").notNull().default(""),
    heroImageUrl: text("hero_image_url").notNull().default(""),
    storyHeading: text("story_heading").notNull().default(""),
    storyBody: text("story_body").notNull().default(""),
    highlightsJson: text("highlights_json").notNull().default("[]"),
    testimonialsJson: text("testimonials_json").notNull().default("[]"),
    faqsJson: text("faqs_json").notNull().default("[]"),
    themeAccent: text("theme_accent").notNull().default("#EA5B0C"),
    themeBg: text("theme_bg").notNull().default("#F6F4EF"),
    themeSurfaceDark: text("theme_surface_dark").notNull().default("#141413"),
    promoBannerText: text("promo_banner_text").notNull().default(""),
    promoBadge: text("promo_badge").notNull().default(""),
    promoCouponCode: text("promo_coupon_code").notNull().default(""),
    promoEndsAt: integer("promo_ends_at", { mode: "timestamp" }),
    whatsappPrefill: text("whatsapp_prefill").notNull().default(""),
    showMainStoreLink: integer("show_main_store_link", { mode: "boolean" })
      .notNull()
      .default(true),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    lastDomainCheckJson: text("last_domain_check_json").notNull().default(""),
    lastDomainCheckedAt: integer("last_domain_checked_at", { mode: "timestamp" }),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_microsites_subdomain").on(table.subdomain),
    index("idx_microsites_custom_domain").on(table.customDomain),
    index("idx_microsites_product").on(table.productId),
  ]
);

export const analyticsEvents = sqliteTable(
  "analytics_events",
  {
    id: text("id").primaryKey(),
    eventType: text("event_type").notNull(),
    host: text("host").notNull().default(""),
    micrositeId: text("microsite_id").notNull().default(""),
    path: text("path").notNull(),
    productId: text("product_id").notNull().default(""),
    orderId: text("order_id").notNull().default(""),
    revenuePaise: integer("revenue_paise").notNull().default(0),
    sessionId: text("session_id").notNull().default(""),
    visitorHash: text("visitor_hash").notNull().default(""),
    referrerDomain: text("referrer_domain").notNull().default(""),
    utmSource: text("utm_source").notNull().default(""),
    utmMedium: text("utm_medium").notNull().default(""),
    utmCampaign: text("utm_campaign").notNull().default(""),
    deviceType: text("device_type").notNull().default("desktop"),
    browser: text("browser").notNull().default(""),
    os: text("os").notNull().default(""),
    durationMs: integer("duration_ms").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_analytics_created").on(table.createdAt),
    index("idx_analytics_type_created").on(table.eventType, table.createdAt),
    index("idx_analytics_host_created").on(table.host, table.createdAt),
    index("idx_analytics_microsite_created").on(
      table.micrositeId,
      table.createdAt
    ),
    index("idx_analytics_product_created").on(table.productId, table.createdAt),
    index("idx_analytics_session_created").on(table.sessionId, table.createdAt),
  ]
);
