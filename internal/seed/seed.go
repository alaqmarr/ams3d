package seed

import (
	"context"
	"time"

	"ams3d/internal/catalog"
	"ams3d/internal/db"
)

// StarterSummary matches seedStarterCatalog() return payload from src/db/seed.ts.
type StarterSummary struct {
	CategoriesAdded      int `json:"categoriesAdded"`
	ColorsAdded          int `json:"colorsAdded"`
	ProductsAdded        int `json:"productsAdded"`
	ShippingMethodsAdded int `json:"shippingMethodsAdded"`
	PincodeRulesAdded    int `json:"pincodeRulesAdded"`
}

// SeedStarterCatalog populates baseline colors, categories, shipping, pincodes, and a starter item if products is empty.
func SeedStarterCatalog(ctx context.Context) (*StarterSummary, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	var existing int
	if err := conn.QueryRow(`SELECT COUNT(*) FROM products`).Scan(&existing); err == nil && existing > 0 {
		return &StarterSummary{}, nil
	}

	now := time.Now().Unix()

	colors := []struct {
		id, name, hex, mat, finish string
		surcharge, sort            int
	}{
		{"col-terracotta", "Molten Terracotta", "#D94E1F", "PLA+", "matte", 0, 1},
		{"col-carbon", "Carbon Black", "#1B1A18", "PLA+", "matte", 0, 2},
		{"col-alabaster", "Warm Alabaster", "#ECE7DD", "PLA+", "matte", 0, 3},
		{"col-champagne", "Silk Champagne Gold", "#C59B48", "Silk PLA", "silk", 5000, 4},
		{"col-sage", "Studio Sage Olive", "#586F5B", "PLA+", "matte", 0, 5},
		{"col-cobalt", "Cobalt Blue", "#1E4B8F", "PETG", "glossy", 4000, 6},
		{"col-walnut", "Walnut Wood-Fill", "#6B4C35", "Wood PLA", "matte", 8000, 7},
		{"col-frost", "Translucent Frost", "#D8E1E6", "PETG", "glossy", 6000, 8},
	}
	for _, c := range colors {
		_, _ = conn.Exec(`
			INSERT OR IGNORE INTO filament_colors (id, name, hex, material_type, finish, surcharge_paise, in_stock, sort_order, created_at)
			VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
		`, c.id, c.name, c.hex, c.mat, c.finish, c.surcharge, c.sort, now)
	}

	cats := []struct {
		id, name, slug, desc string
		sort                 int
	}{
		{"cat-nameplates", "Custom Nameplates", "custom-nameplates", "Two-color desk nameplates, studio signs, and door plaques.", 1},
		{"cat-desk-gear", "Desk & Home", "desk-studio-gear", "Desk organizers, headphone stands, and controller holders.", 2},
		{"cat-gifts", "Personalized Gifts", "personalized-gifts", "Custom name keychains, luggage tags, and keepsakes.", 3},
		{"cat-lamps", "Photo Lamps & Planters", "lithophanes-decor", "3D photo lamps and textured planters.", 4},
		{"cat-cultural", "Cultural & Faith", "cultural", "Calligraphy plaques, festive lanterns, faith symbols, and family signs.", 5},
	}
	for _, c := range cats {
		_, _ = conn.Exec(`
			INSERT OR IGNORE INTO categories (id, name, slug, description, image_url, sort_order, active, created_at)
			VALUES (?, ?, ?, ?, '', ?, 1, ?)
		`, c.id, c.name, c.slug, c.desc, c.sort, now)
	}

	ships := []struct {
		id, name, code, desc string
		rate                 int
		freeAbove            any
		minD, maxD, pickup   int
		sort                 int
	}{
		{"ship-standard", "Standard Tracked Courier", "standard", "Insured surface & air courier in custom foam-lined box.", 7900, 199900, 3, 6, 0, 1},
		{"ship-express", "Express Priority Print & Air Ship", "express", "Jumps print queue and dispatches via express air courier.", 19900, nil, 2, 3, 0, 2},
		{"ship-hyperlocal", "Local Rider Delivery", "hyperlocal", "Same-day rider delivery in metro zones once your print is ready.", 12000, 249900, 1, 2, 0, 3},
		{"ship-pickup", "Pickup at Workshop", "pickup", "Pick up your order directly from our AMS 3D Printing workshop.", 0, 0, 1, 2, 1, 4},
	}
	for _, s := range ships {
		_, _ = conn.Exec(`
			INSERT OR IGNORE INTO shipping_methods (id, name, code, description, rate_paise, free_above_paise, min_days, max_days, is_pickup, active, sort_order)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
		`, s.id, s.name, s.code, s.desc, s.rate, s.freeAbove, s.minD, s.maxD, s.pickup, s.sort)
	}

	pins := []struct {
		id, pat, city, state, zone string
		fee, eta                   int
	}{
		{"pin-blr", "560*", "Bengaluru", "Karnataka", "Metro Air", 0, 2},
		{"pin-del", "110*", "New Delhi", "Delhi", "Metro Air", 0, 3},
		{"pin-mum", "400*", "Mumbai", "Maharashtra", "Metro Air", 0, 3},
		{"pin-hyd", "500*", "Secunderabad / Hyderabad", "Telangana", "Home Metro", 0, 1},
		{"pin-chn", "600*", "Chennai", "Tamil Nadu", "South Express", 0, 2},
		{"pin-pun", "411*", "Pune", "Maharashtra", "West Corridor", 0, 3},
		{"pin-kol", "700*", "Kolkata", "West Bengal", "East Air", 0, 4},
		{"pin-ahm", "380*", "Ahmedabad", "Gujarat", "West Corridor", 0, 3},
		{"pin-national", "*", "", "", "Pan-India Courier", 3000, 5},
	}
	for _, p := range pins {
		_, _ = conn.Exec(`
			INSERT OR IGNORE INTO serviceable_pincodes (id, pattern, city, state, zone, extra_fee_paise, eta_days_override, cod_available, active)
			VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)
		`, p.id, p.pat, p.city, p.state, p.zone, p.fee, p.eta)
	}

	// Starter product so fresh installs render immediately after /setup
	_, _ = conn.Exec(`
		INSERT OR IGNORE INTO products (id, category_id, name, slug, short_description, description, base_price_paise, compare_at_price_paise, sku, lead_time_days, weight_grams, is_customizable, show_3d_preview, is_cultural, preview_preset, featured, active, created_at, updated_at)
		VALUES ('prod-desk-nameplate', 'cat-nameplates', 'Two-Color Custom 3D Desk Nameplate', 'dual-layer-custom-desk-nameplate', 'Custom two-color desk nameplate with raised lettering.', 'Multi-color printed desk nameplate with your name, colors, and steady base.', 69900, 89900, 'AMS-NP-01', 2, 220, 1, 1, 0, 'nameplate', 1, 1, ?, ?)
	`, now, now)
	_, _ = conn.Exec(`INSERT OR IGNORE INTO product_images (id, product_id, url, alt, sort_order) VALUES ('img-np-1', 'prod-desk-nameplate', '/showcase/desk-nameplate.jpg', 'Dual-Layer Custom 3D Desk Nameplate', 0)`)
	_, _ = conn.Exec(`INSERT OR IGNORE INTO product_colors (id, product_id, color_id) VALUES ('pc-np-1', 'prod-desk-nameplate', 'col-carbon'), ('pc-np-2', 'prod-desk-nameplate', 'col-terracotta')`)

	catalog.InvalidateCatalogCaches(ctx)
	return &StarterSummary{
		CategoriesAdded:      len(cats),
		ColorsAdded:          len(colors),
		ProductsAdded:        1,
		ShippingMethodsAdded: len(ships),
		PincodeRulesAdded:    len(pins),
	}, nil
}
