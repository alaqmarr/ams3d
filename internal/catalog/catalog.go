package catalog

import (
	"context"
	"database/sql"
	"encoding/json"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/db"
)

type CategoryRow struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Slug        string `json:"slug"`
	Description string `json:"description"`
	ImageUrl    string `json:"imageUrl"`
	SortOrder   int    `json:"sortOrder"`
	Active      bool   `json:"active"`
	CreatedAt   string `json:"createdAt"`
}

type HydratedColor struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Hex            string `json:"hex"`
	MaterialType   string `json:"materialType"`
	Finish         string `json:"finish"`
	SurchargePaise int    `json:"surchargePaise"`
	InStock        bool   `json:"inStock"`
}

type HydratedImage struct {
	ID        string  `json:"id"`
	URL       string  `json:"url"`
	Alt       string  `json:"alt"`
	ColorID   *string `json:"colorId"`
	SortOrder int     `json:"sortOrder"`
}

type HydratedVariant struct {
	ID              string `json:"id"`
	Name            string `json:"name"`
	SKU             string `json:"sku"`
	PriceDeltaPaise int    `json:"priceDeltaPaise"`
	DimensionsMm    string `json:"dimensionsMm"`
	WeightGrams     int    `json:"weightGrams"`
	InStock         bool   `json:"inStock"`
	SortOrder       int    `json:"sortOrder"`
}

type CustomChoice struct {
	Label           string `json:"label"`
	Value           string `json:"value"`
	PriceDeltaPaise *int   `json:"priceDeltaPaise,omitempty"`
	Hex             string `json:"hex,omitempty"`
}

type HydratedCustomOption struct {
	ID              string         `json:"id"`
	FieldKey        string         `json:"fieldKey"`
	Label           string         `json:"label"`
	FieldType       string         `json:"fieldType"`
	Required        bool           `json:"required"`
	Placeholder     string         `json:"placeholder"`
	HelpText        string         `json:"helpText"`
	MaxLength       *int           `json:"maxLength"`
	PriceDeltaPaise int            `json:"priceDeltaPaise"`
	Choices         []CustomChoice `json:"choices"`
	SortOrder       int            `json:"sortOrder"`
}

type HydratedProduct struct {
	ID                  string                 `json:"id"`
	CategoryID          *string                `json:"categoryId"`
	CategoryName        string                 `json:"categoryName"`
	CategorySlug        string                 `json:"categorySlug"`
	Name                string                 `json:"name"`
	Slug                string                 `json:"slug"`
	ShortDescription    string                 `json:"shortDescription"`
	Description         string                 `json:"description"`
	BasePricePaise      int                    `json:"basePricePaise"`
	CompareAtPricePaise *int                   `json:"compareAtPricePaise"`
	SKU                 string                 `json:"sku"`
	LeadTimeDays        int                    `json:"leadTimeDays"`
	WeightGrams         int                    `json:"weightGrams"`
	IsCustomizable      bool                   `json:"isCustomizable"`
	Show3dPreview       bool                   `json:"show3dPreview"`
	IsCultural          bool                   `json:"isCultural"`
	CulturalTradition   string                 `json:"culturalTradition"`
	PreviewPreset       string                 `json:"previewPreset"`
	Featured            bool                   `json:"featured"`
	Active              bool                   `json:"active"`
	SeoTitle            string                 `json:"seoTitle"`
	SeoDescription      string                 `json:"seoDescription"`
	InstagramPostUrl    string                 `json:"instagramPostUrl"`
	InstagramMediaId    string                 `json:"instagramMediaId"`
	MetaCatalogItemId   string                 `json:"metaCatalogItemId"`
	UpdatedAt           string                 `json:"updatedAt"`
	Images              []HydratedImage        `json:"images"`
	Variants            []HydratedVariant      `json:"variants"`
	CustomOptions       []HydratedCustomOption `json:"customOptions"`
	Colors              []HydratedColor        `json:"colors"`
}

type ShippingMethodRow struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Code           string `json:"code"`
	Description    string `json:"description"`
	RatePaise      int    `json:"ratePaise"`
	FreeAbovePaise *int   `json:"freeAbovePaise"`
	MinDays        int    `json:"minDays"`
	MaxDays        int    `json:"maxDays"`
	IsPickup       bool   `json:"isPickup"`
	Active         bool   `json:"active"`
	SortOrder      int    `json:"sortOrder"`
}

func safeParseChoices(raw string) []CustomChoice {
	if strings.TrimSpace(raw) == "" {
		return make([]CustomChoice, 0)
	}
	var out []CustomChoice
	if err := json.Unmarshal([]byte(raw), &out); err != nil || out == nil {
		return make([]CustomChoice, 0)
	}
	return out
}

// GetActiveCategories returns active categories ordered by sortOrder then name.
func GetActiveCategories(ctx context.Context) ([]CategoryRow, error) {
	if cached, ok := cache.Get[[]CategoryRow](ctx, "categories:active"); ok && cached != nil {
		return cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return make([]CategoryRow, 0), err
	}

	rows, err := conn.Query(`
		SELECT id, name, slug, description, image_url, sort_order, active, created_at
		FROM categories
		WHERE active = 1
		ORDER BY sort_order ASC, name ASC
	`)
	if err != nil {
		return make([]CategoryRow, 0), err
	}
	defer rows.Close()

	res := make([]CategoryRow, 0)
	for rows.Next() {
		var c CategoryRow
		var activeInt int
		var createdSec int64
		if err := rows.Scan(&c.ID, &c.Name, &c.Slug, &c.Description, &c.ImageUrl, &c.SortOrder, &activeInt, &createdSec); err != nil {
			continue
		}
		c.Active = activeInt != 0
		c.CreatedAt = db.UnixToISO(createdSec)
		res = append(res, c)
	}

	cache.Set(ctx, "categories:active", res, 300*time.Second)
	return res, nil
}

// GetActiveColors returns in-stock filament colors.
func GetActiveColors(ctx context.Context) ([]HydratedColor, error) {
	if cached, ok := cache.Get[[]HydratedColor](ctx, "colors:active"); ok && cached != nil {
		return cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return make([]HydratedColor, 0), err
	}

	rows, err := conn.Query(`
		SELECT id, name, hex, material_type, finish, surcharge_paise, in_stock
		FROM filament_colors
		WHERE in_stock = 1
		ORDER BY sort_order ASC, name ASC
	`)
	if err != nil {
		return make([]HydratedColor, 0), err
	}
	defer rows.Close()

	res := make([]HydratedColor, 0)
	for rows.Next() {
		var c HydratedColor
		var stockInt int
		if err := rows.Scan(&c.ID, &c.Name, &c.Hex, &c.MaterialType, &c.Finish, &c.SurchargePaise, &stockInt); err != nil {
			continue
		}
		c.InStock = stockInt != 0
		res = append(res, c)
	}

	cache.Set(ctx, "colors:active", res, 300*time.Second)
	return res, nil
}

type rawProduct struct {
	id, name, slug, shortDesc, desc, sku, previewPreset string
	seoTitle, seoDesc, igPostUrl, igMediaId, metaCatId string
	culturalTradition                                  string
	catID                                              sql.NullString
	basePrice, leadTime, weight                        int
	comparePrice                                       sql.NullInt64
	isCust, show3d, isCultural, featured, active       int
	updatedAt                                          int64
}

func hydrateProductList(conn *sql.DB, baseRows []rawProduct) []HydratedProduct {
	if len(baseRows) == 0 {
		return make([]HydratedProduct, 0)
	}

	catMap := make(map[string]CategoryRow)
	if crows, err := conn.Query(`SELECT id, name, slug FROM categories`); err == nil {
		for crows.Next() {
			var c CategoryRow
			if err := crows.Scan(&c.ID, &c.Name, &c.Slug); err == nil {
				catMap[c.ID] = c
			}
		}
		crows.Close()
	}

	colorMap := make(map[string]HydratedColor)
	if clrows, err := conn.Query(`SELECT id, name, hex, material_type, finish, surcharge_paise, in_stock FROM filament_colors ORDER BY sort_order ASC`); err == nil {
		for clrows.Next() {
			var cl HydratedColor
			var stock int
			if err := clrows.Scan(&cl.ID, &cl.Name, &cl.Hex, &cl.MaterialType, &cl.Finish, &cl.SurchargePaise, &stock); err == nil {
				cl.InStock = stock != 0
				colorMap[cl.ID] = cl
			}
		}
		clrows.Close()
	}

	imgMap := make(map[string][]HydratedImage)
	if irows, err := conn.Query(`SELECT id, product_id, url, alt, color_id, sort_order FROM product_images ORDER BY sort_order ASC`); err == nil {
		for irows.Next() {
			var img HydratedImage
			var pid string
			var colID sql.NullString
			if err := irows.Scan(&img.ID, &pid, &img.URL, &img.Alt, &colID, &img.SortOrder); err == nil {
				if colID.Valid {
					s := colID.String
					img.ColorID = &s
				}
				imgMap[pid] = append(imgMap[pid], img)
			}
		}
		irows.Close()
	}

	varMap := make(map[string][]HydratedVariant)
	if vrows, err := conn.Query(`SELECT id, product_id, name, sku, price_delta_paise, dimensions_mm, weight_grams, in_stock, sort_order FROM product_variants ORDER BY sort_order ASC`); err == nil {
		for vrows.Next() {
			var v HydratedVariant
			var pid string
			var stock int
			if err := vrows.Scan(&v.ID, &pid, &v.Name, &v.SKU, &v.PriceDeltaPaise, &v.DimensionsMm, &v.WeightGrams, &stock, &v.SortOrder); err == nil {
				v.InStock = stock != 0
				varMap[pid] = append(varMap[pid], v)
			}
		}
		vrows.Close()
	}

	optMap := make(map[string][]HydratedCustomOption)
	if orows, err := conn.Query(`SELECT id, product_id, field_key, label, field_type, required, placeholder, help_text, max_length, price_delta_paise, choices_json, sort_order FROM product_custom_options ORDER BY sort_order ASC`); err == nil {
		for orows.Next() {
			var opt HydratedCustomOption
			var pid, choicesRaw string
			var reqInt int
			var maxLen sql.NullInt64
			if err := orows.Scan(&opt.ID, &pid, &opt.FieldKey, &opt.Label, &opt.FieldType, &reqInt, &opt.Placeholder, &opt.HelpText, &maxLen, &opt.PriceDeltaPaise, &choicesRaw, &opt.SortOrder); err == nil {
				opt.Required = reqInt != 0
				if maxLen.Valid {
					v := int(maxLen.Int64)
					opt.MaxLength = &v
				}
				opt.Choices = safeParseChoices(choicesRaw)
				optMap[pid] = append(optMap[pid], opt)
			}
		}
		orows.Close()
	}

	prodColorMap := make(map[string][]HydratedColor)
	if pcrows, err := conn.Query(`SELECT product_id, color_id FROM product_colors`); err == nil {
		for pcrows.Next() {
			var pid, cid string
			if err := pcrows.Scan(&pid, &cid); err == nil {
				if c, ok := colorMap[cid]; ok {
					prodColorMap[pid] = append(prodColorMap[pid], c)
				}
			}
		}
		pcrows.Close()
	}

	out := make([]HydratedProduct, 0, len(baseRows))
	for _, p := range baseRows {
		var catPtr *string
		catName := "Custom 3D"
		catSlug := ""
		if p.catID.Valid && p.catID.String != "" {
			s := p.catID.String
			catPtr = &s
			if cat, ok := catMap[s]; ok {
				catName = cat.Name
				catSlug = cat.Slug
			}
		}
		var compPtr *int
		if p.comparePrice.Valid {
			v := int(p.comparePrice.Int64)
			compPtr = &v
		}

		imgs := imgMap[p.id]
		if imgs == nil {
			imgs = make([]HydratedImage, 0)
		}
		vars := varMap[p.id]
		if vars == nil {
			vars = make([]HydratedVariant, 0)
		}
		opts := optMap[p.id]
		if opts == nil {
			opts = make([]HydratedCustomOption, 0)
		}
		cols := prodColorMap[p.id]
		if cols == nil {
			cols = make([]HydratedColor, 0)
		}

		out = append(out, HydratedProduct{
			ID:                  p.id,
			CategoryID:          catPtr,
			CategoryName:        catName,
			CategorySlug:        catSlug,
			Name:                p.name,
			Slug:                p.slug,
			ShortDescription:    p.shortDesc,
			Description:         p.desc,
			BasePricePaise:      p.basePrice,
			CompareAtPricePaise: compPtr,
			SKU:                 p.sku,
			LeadTimeDays:        p.leadTime,
			WeightGrams:         p.weight,
			IsCustomizable:      p.isCust != 0,
			Show3dPreview:       p.show3d != 0,
			IsCultural:          p.isCultural != 0,
			CulturalTradition:   p.culturalTradition,
			PreviewPreset:       p.previewPreset,
			Featured:            p.featured != 0,
			Active:              p.active != 0,
			SeoTitle:            p.seoTitle,
			SeoDescription:      p.seoDesc,
			InstagramPostUrl:    p.igPostUrl,
			InstagramMediaId:    p.igMediaId,
			MetaCatalogItemId:   p.metaCatId,
			UpdatedAt:           formatUnixUTC(p.updatedAt),
			Images:              imgs,
			Variants:            vars,
			CustomOptions:       opts,
			Colors:              cols,
		})
	}
	return out
}

func formatUnixUTC(sec int64) string {
	if sec > 0 {
		return time.Unix(sec, 0).UTC().Format(time.RFC3339)
	}
	return time.Now().UTC().Format(time.RFC3339)
}

func scanRawProducts(rows *sql.Rows) []rawProduct {
	list := make([]rawProduct, 0)
	for rows.Next() {
		var p rawProduct
		if err := rows.Scan(
			&p.id, &p.catID, &p.name, &p.slug, &p.shortDesc, &p.desc,
			&p.basePrice, &p.comparePrice, &p.sku, &p.leadTime, &p.weight,
			&p.isCust, &p.show3d, &p.isCultural, &p.culturalTradition, &p.previewPreset,
			&p.featured, &p.active, &p.seoTitle, &p.seoDesc,
			&p.igPostUrl, &p.igMediaId, &p.metaCatId, &p.updatedAt,
		); err == nil {
			list = append(list, p)
		}
	}
	return list
}

const selectProductColumns = `
	id, category_id,
	COALESCE(name, ''), COALESCE(slug, ''), COALESCE(short_description, ''), COALESCE(description, ''),
	COALESCE(base_price_paise, 0), compare_at_price_paise, COALESCE(sku, ''), COALESCE(lead_time_days, 2), COALESCE(weight_grams, 0),
	COALESCE(is_customizable, 0), COALESCE(show_3d_preview, 0), COALESCE(is_cultural, 0), COALESCE(cultural_tradition, ''), COALESCE(preview_preset, 'general'),
	COALESCE(featured, 0), COALESCE(active, 1), COALESCE(seo_title, ''), COALESCE(seo_description, ''),
	COALESCE(instagram_post_url, ''), COALESCE(instagram_media_id, ''), COALESCE(meta_catalog_item_id, ''), COALESCE(updated_at, 0)
`

// GetActiveProducts returns hydrated active products matching optional filters.
func GetActiveProducts(ctx context.Context, featuredOnly bool, categorySlug string, culturalOnly bool) ([]HydratedProduct, error) {
	featPart := "all"
	if featuredOnly {
		featPart = "feat"
	}
	cultPart := "any"
	if culturalOnly {
		cultPart = "cult"
	}
	catPart := categorySlug
	if catPart == "" {
		catPart = "all"
	}
	cacheKey := "products:list:" + featPart + ":" + cultPart + ":" + catPart
	if cached, ok := cache.Get[[]HydratedProduct](ctx, cacheKey); ok && cached != nil {
		return cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return make([]HydratedProduct, 0), err
	}

	rows, err := conn.Query(`SELECT ` + selectProductColumns + ` FROM products WHERE active = 1 ORDER BY featured DESC, created_at DESC`)
	if err != nil {
		return make([]HydratedProduct, 0), err
	}
	raws := scanRawProducts(rows)
	rows.Close()

	if featuredOnly {
		filtered := make([]rawProduct, 0, len(raws))
		for _, r := range raws {
			if r.featured != 0 {
				filtered = append(filtered, r)
			}
		}
		raws = filtered
	}

	hydrated := hydrateProductList(conn, raws)
	if categorySlug != "" || culturalOnly {
		filtered := make([]HydratedProduct, 0, len(hydrated))
		for _, p := range hydrated {
			if categorySlug != "" && p.CategorySlug != categorySlug {
				continue
			}
			if culturalOnly && !(p.IsCultural || p.CategorySlug == "cultural") {
				continue
			}
			filtered = append(filtered, p)
		}
		hydrated = filtered
	}

	cache.Set(ctx, cacheKey, hydrated, 300*time.Second)
	return hydrated, nil
}

// GetProductBySlug returns one active hydrated product by slug.
func GetProductBySlug(ctx context.Context, slug string) (*HydratedProduct, error) {
	cacheKey := "products:slug:" + slug
	if cached, ok := cache.Get[HydratedProduct](ctx, cacheKey); ok && cached.ID != "" {
		return &cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}

	rows, err := conn.Query(`SELECT `+selectProductColumns+` FROM products WHERE slug = ? LIMIT 1`, slug)
	if err != nil {
		return nil, err
	}
	raws := scanRawProducts(rows)
	rows.Close()
	if len(raws) == 0 || raws[0].active == 0 {
		return nil, nil
	}

	hydrated := hydrateProductList(conn, raws)
	if len(hydrated) == 0 {
		return nil, nil
	}
	item := hydrated[0]
	cache.Set(ctx, cacheKey, item, 300*time.Second)
	return &item, nil
}

// GetProductByID returns one hydrated product by ID (even if inactive) for admin endpoints.
func GetProductByID(id string) (*HydratedProduct, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	rows, err := conn.Query(`SELECT `+selectProductColumns+` FROM products WHERE id = ? LIMIT 1`, id)
	if err != nil {
		return nil, err
	}
	raws := scanRawProducts(rows)
	rows.Close()
	if len(raws) == 0 {
		return nil, nil
	}
	hydrated := hydrateProductList(conn, raws)
	if len(hydrated) == 0 {
		return nil, nil
	}
	item := hydrated[0]
	return &item, nil
}

// GetActiveShippingMethods returns active shipping methods sorted by sortOrder.
func GetActiveShippingMethods(ctx context.Context) ([]ShippingMethodRow, error) {
	if cached, ok := cache.Get[[]ShippingMethodRow](ctx, "shipping:methods"); ok && cached != nil {
		return cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return make([]ShippingMethodRow, 0), err
	}
	rows, err := conn.Query(`
		SELECT id, name, code, description, rate_paise, free_above_paise, min_days, max_days, is_pickup, active, sort_order
		FROM shipping_methods
		WHERE active = 1
		ORDER BY sort_order ASC
	`)
	if err != nil {
		return make([]ShippingMethodRow, 0), err
	}
	defer rows.Close()

	res := make([]ShippingMethodRow, 0)
	for rows.Next() {
		var m ShippingMethodRow
		var freeAbove sql.NullInt64
		var isPickupInt, activeInt int
		if err := rows.Scan(&m.ID, &m.Name, &m.Code, &m.Description, &m.RatePaise, &freeAbove, &m.MinDays, &m.MaxDays, &isPickupInt, &activeInt, &m.SortOrder); err != nil {
			continue
		}
		if freeAbove.Valid {
			v := int(freeAbove.Int64)
			m.FreeAbovePaise = &v
		}
		m.IsPickup = isPickupInt != 0
		m.Active = activeInt != 0
		res = append(res, m)
	}

	cache.Set(ctx, "shipping:methods", res, 300*time.Second)
	return res, nil
}

// InvalidateCatalogCaches clears all catalog, category, color, and shipping Redis keys.
func InvalidateCatalogCaches(ctx context.Context) {
	cache.InvalidatePrefix(ctx, "products:")
	cache.InvalidatePrefix(ctx, "categories:")
	cache.InvalidatePrefix(ctx, "colors:")
	cache.InvalidatePrefix(ctx, "shipping:")
}
