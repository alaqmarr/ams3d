package db

import (
	"database/sql"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

var (
	dbOnce    sync.Once
	sharedDB  *sql.DB
	initError error
)

// ResolveDBPath resolves DATABASE_PATH identically to src/db/index.ts.
func ResolveDBPath() string {
	configured := strings.TrimSpace(os.Getenv("DATABASE_PATH"))
	if configured == "" {
		configured = "./data/ams3d.db"
	}
	if filepath.IsAbs(configured) {
		return configured
	}
	wd, _ := os.Getwd()
	return filepath.Join(wd, configured)
}

// GetDB returns the singleton WAL-configured SQLite connection using modernc.org/sqlite.
func GetDB() (*sql.DB, error) {
	dbOnce.Do(func() {
		dbPath := ResolveDBPath()
		if err := os.MkdirAll(filepath.Dir(dbPath), 0o755); err != nil {
			initError = err
			return
		}

		// modernc.org/sqlite expects forward-slash or properly encoded file URI query params.
		slashed := filepath.ToSlash(dbPath)
		q := url.Values{}
		q.Add("_pragma", "journal_mode(WAL)")
		q.Add("_pragma", "synchronous(NORMAL)")
		q.Add("_pragma", "busy_timeout(5000)")
		q.Add("_pragma", "foreign_keys(ON)")
		q.Add("_pragma", "temp_store(MEMORY)")
		q.Add("_pragma", "cache_size(-16000)")
		q.Add("_pragma", "mmap_size(134217728)")
		q.Add("_pragma", "wal_autocheckpoint(1000)")
		q.Set("_txlock", "immediate")

		dsn := "file:" + slashed + "?" + q.Encode()
		conn, err := sql.Open("sqlite", dsn)
		if err != nil {
			initError = err
			return
		}

		// Serialize writes cleanly across goroutines while Node SSR reads concurrently via WAL.
		conn.SetMaxOpenConns(1)
		conn.SetMaxIdleConns(1)
		conn.SetConnMaxLifetime(0)

		if err := initializeTables(conn); err != nil {
			_ = conn.Close()
			initError = err
			return
		}

		sharedDB = conn
	})
	return sharedDB, initError
}

func initializeTables(conn *sql.DB) error {
	_, err := conn.Exec(`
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
	`)
	if err != nil {
		return err
	}
	return migrateColumns(conn)
}

func columnExists(conn *sql.DB, table, col string) bool {
	rows, err := conn.Query("PRAGMA table_info(" + table + ")")
	if err != nil {
		return false
	}
	defer rows.Close()
	for rows.Next() {
		var cid int
		var name, ctype string
		var notnull int
		var dflt sql.NullString
		var pk int
		if rows.Scan(&cid, &name, &ctype, &notnull, &dflt, &pk) == nil && name == col {
			return true
		}
	}
	return false
}

func migrateColumns(conn *sql.DB) error {
	migrations := []struct {
		table string
		col   string
		ddl   string
	}{
		{"products", "cultural_tradition", "ALTER TABLE products ADD COLUMN cultural_tradition TEXT NOT NULL DEFAULT ''"},
		{"orders", "coupon_code", "ALTER TABLE orders ADD COLUMN coupon_code TEXT NOT NULL DEFAULT ''"},
		{"orders", "discount_paise", "ALTER TABLE orders ADD COLUMN discount_paise INTEGER NOT NULL DEFAULT 0"},
		{"orders", "microsite_id", "ALTER TABLE orders ADD COLUMN microsite_id TEXT NOT NULL DEFAULT ''"},
		{"orders", "source_host", "ALTER TABLE orders ADD COLUMN source_host TEXT NOT NULL DEFAULT ''"},
	}
	for _, m := range migrations {
		if !columnExists(conn, m.table, m.col) {
			if _, err := conn.Exec(m.ddl); err != nil {
				return err
			}
		}
	}
	return nil
}

// SqliteHealth matches getSqliteHealth() in src/db/index.ts.
type SqliteHealth struct {
	JournalMode  string `json:"journalMode"`
	DbSizeBytes  int64  `json:"dbSizeBytes"`
	WalSizeBytes int64  `json:"walSizeBytes"`
	DbPath       string `json:"dbPath"`
}

// GetSqliteHealth returns live SQLite file and WAL sizes.
func GetSqliteHealth(conn *sql.DB) SqliteHealth {
	var journalMode string
	var pageSize, pageCount int64
	_ = conn.QueryRow(`PRAGMA journal_mode`).Scan(&journalMode)
	_ = conn.QueryRow(`PRAGMA page_size`).Scan(&pageSize)
	_ = conn.QueryRow(`PRAGMA page_count`).Scan(&pageCount)

	dbPath := ResolveDBPath()
	var walSize int64
	if info, err := os.Stat(dbPath + "-wal"); err == nil {
		walSize = info.Size()
	}

	return SqliteHealth{
		JournalMode:  strings.ToUpper(journalMode),
		DbSizeBytes:  pageSize * pageCount,
		WalSizeBytes: walSize,
		DbPath:       dbPath,
	}
}

// BoolToInt converts bool to SQLite 0/1 integer.
func BoolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

// UnixToISO converts Unix seconds to an ISO-8601 UTC timestamp string matching Drizzle JSON serialization.
func UnixToISO(sec int64) string {
	return time.Unix(sec, 0).UTC().Format("2006-01-02T15:04:05.000Z")
}

// NullUnixToISO converts nullable Unix seconds to *string.
func NullUnixToISO(n sql.NullInt64) *string {
	if !n.Valid {
		return nil
	}
	s := UnixToISO(n.Int64)
	return &s
}
