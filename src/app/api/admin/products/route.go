package route

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/crypto"
	"ams3d/internal/db"
	"ams3d/internal/httpx"

	"github.com/google/uuid"
)

type productWritePayload struct {
	CategoryID          *string `json:"categoryId"`
	Name                string  `json:"name"`
	Slug                string  `json:"slug"`
	ShortDescription    string  `json:"shortDescription"`
	Description         string  `json:"description"`
	BasePricePaise      *int    `json:"basePricePaise"`
	CompareAtPricePaise *int    `json:"compareAtPricePaise"`
	SKU                 string  `json:"sku"`
	LeadTimeDays        *int    `json:"leadTimeDays"`
	WeightGrams         *int    `json:"weightGrams"`
	IsCustomizable      *bool   `json:"isCustomizable"`
	Show3dPreview       *bool   `json:"show3dPreview"`
	IsCultural          *bool   `json:"isCultural"`
	CulturalTradition   string  `json:"culturalTradition"`
	PreviewPreset       string  `json:"previewPreset"`
	Featured            *bool   `json:"featured"`
	Active              *bool   `json:"active"`
	SeoTitle            string  `json:"seoTitle"`
	SeoDescription      string  `json:"seoDescription"`
	InstagramPostUrl    string  `json:"instagramPostUrl"`
	InstagramMediaId    string  `json:"instagramMediaId"`
	MetaCatalogItemId   string  `json:"metaCatalogItemId"`
	ColorIds            []string `json:"colorIds"`
	Images              []struct {
		URL     string  `json:"url"`
		Alt     string  `json:"alt"`
		ColorID *string `json:"colorId"`
	} `json:"images"`
	Variants []struct {
		ID              string `json:"id"`
		Name            string `json:"name"`
		SKU             string `json:"sku"`
		PriceDeltaPaise int    `json:"priceDeltaPaise"`
		DimensionsMm    string `json:"dimensionsMm"`
		WeightGrams     *int   `json:"weightGrams"`
		InStock         *bool  `json:"inStock"`
	} `json:"variants"`
	CustomOptions []struct {
		ID              string `json:"id"`
		FieldKey        string `json:"fieldKey"`
		Label           string `json:"label"`
		FieldType       string `json:"fieldType"`
		Required        bool   `json:"required"`
		Placeholder     string `json:"placeholder"`
		HelpText        string `json:"helpText"`
		MaxLength       *int   `json:"maxLength"`
		PriceDeltaPaise int    `json:"priceDeltaPaise"`
		Choices         []any  `json:"choices"`
	} `json:"customOptions"`
}

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	cats := make([]catalog.CategoryRow, 0)
	catNames := make(map[string]string)
	if rows, err := conn.Query(`SELECT id, name, slug, description, image_url, sort_order, active, created_at FROM categories`); err == nil {
		for rows.Next() {
			var c catalog.CategoryRow
			var actInt int
			var cSec int64
			if rows.Scan(&c.ID, &c.Name, &c.Slug, &c.Description, &c.ImageUrl, &c.SortOrder, &actInt, &cSec) == nil {
				c.Active = actInt != 0
				c.CreatedAt = db.UnixToISO(cSec)
				cats = append(cats, c)
				catNames[c.ID] = c.Name
			}
		}
		rows.Close()
	}

	colors := make([]map[string]any, 0)
	if rows, err := conn.Query(`SELECT id, name, hex, material_type, finish, surcharge_paise, in_stock, sort_order, created_at FROM filament_colors`); err == nil {
		for rows.Next() {
			var id, name, hex, mat, fin string
			var sur, stock, sortOrd int
			var cSec int64
			if rows.Scan(&id, &name, &hex, &mat, &fin, &sur, &stock, &sortOrd, &cSec) == nil {
				colors = append(colors, map[string]any{
					"id": id, "name": name, "hex": hex, "materialType": mat,
					"finish": fin, "surchargePaise": sur, "inStock": stock != 0,
					"sortOrder": sortOrd, "createdAt": db.UnixToISO(cSec),
				})
			}
		}
		rows.Close()
	}

	imgFirst := make(map[string]string)
	if rows, err := conn.Query(`SELECT product_id, url FROM product_images ORDER BY sort_order ASC`); err == nil {
		for rows.Next() {
			var pid, u string
			if rows.Scan(&pid, &u) == nil {
				if _, exists := imgFirst[pid]; !exists {
					imgFirst[pid] = u
				}
			}
		}
		rows.Close()
	}

	countByProd := func(table string) map[string]int {
		m := make(map[string]int)
		if rows, err := conn.Query(`SELECT product_id, COUNT(*) FROM ` + table + ` GROUP BY product_id`); err == nil {
			for rows.Next() {
				var pid string
				var cnt int
				if rows.Scan(&pid, &cnt) == nil {
					m[pid] = cnt
				}
			}
			rows.Close()
		}
		return m
	}
	varCounts := countByProd("product_variants")
	optCounts := countByProd("product_custom_options")
	colCounts := countByProd("product_colors")

	items := make([]map[string]any, 0)
	if rows, err := conn.Query(`
		SELECT id, category_id, name, slug, short_description, description,
			base_price_paise, compare_at_price_paise, sku, lead_time_days, weight_grams,
			is_customizable, show_3d_preview, is_cultural, cultural_tradition, preview_preset,
			featured, active, seo_title, seo_description,
			instagram_post_url, instagram_media_id, meta_catalog_item_id, created_at, updated_at
		FROM products ORDER BY created_at DESC
	`); err == nil {
		for rows.Next() {
			var id, name, slug, shortD, desc, sku, cultTrad, preset, seoT, seoD, igURL, igID, mcID string
			var catID sql.NullString
			var cmpP sql.NullInt64
			var baseP, lead, weight, isC, show3d, isCult, feat, act int
			var cSec, uSec int64
			if err := rows.Scan(
				&id, &catID, &name, &slug, &shortD, &desc,
				&baseP, &cmpP, &sku, &lead, &weight,
				&isC, &show3d, &isCult, &cultTrad, &preset,
				&feat, &act, &seoT, &seoD, &igURL, &igID, &mcID, &cSec, &uSec,
			); err == nil {
				var catPtr any = nil
				catName := "Uncategorized"
				if catID.Valid && catID.String != "" {
					catPtr = catID.String
					if cn, ok := catNames[catID.String]; ok {
						catName = cn
					}
				}
				var cmpPtr any = nil
				if cmpP.Valid {
					cmpPtr = int(cmpP.Int64)
				}
				items = append(items, map[string]any{
					"id": id, "categoryId": catPtr, "categoryName": catName,
					"name": name, "slug": slug, "shortDescription": shortD, "description": desc,
					"basePricePaise": baseP, "compareAtPricePaise": cmpPtr, "sku": sku,
					"leadTimeDays": lead, "weightGrams": weight,
					"isCustomizable": isC != 0, "show3dPreview": show3d != 0, "isCultural": isCult != 0,
					"culturalTradition": cultTrad,
					"previewPreset": preset, "featured": feat != 0, "active": act != 0,
					"seoTitle": seoT, "seoDescription": seoD,
					"instagramPostUrl": igURL, "instagramMediaId": igID, "metaCatalogItemId": mcID,
					"primaryImageUrl": imgFirst[id],
					"variantCount":    varCounts[id],
					"optionCount":     optCounts[id],
					"colorCount":      colCounts[id],
					"createdAt":       db.UnixToISO(cSec),
					"updatedAt":       db.UnixToISO(uSec),
				})
			}
		}
		rows.Close()
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"products":   items,
		"categories": cats,
		"colors":     colors,
	})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	var data productWritePayload
	if err := httpx.DecodeJSON(w, r, &data, 2<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	data.Name = strings.TrimSpace(data.Name)
	if len(data.Name) < 2 || data.BasePricePaise == nil || *data.BasePricePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid product data")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	id := uuid.NewString()
	now := time.Now().Unix()
	slugSrc := strings.TrimSpace(data.Slug)
	if slugSrc == "" {
		slugSrc = data.Name
	}
	slug := httpx.Slugify(slugSrc)
	if slug == "" {
		slug = "item-" + id[:6]
	}
	var existing string
	if conn.QueryRow(`SELECT id FROM products WHERE slug = ?`, slug).Scan(&existing) == nil && existing != "" {
		slug += "-" + crypto.RandomHex(2)
	}

	sku := strings.TrimSpace(data.SKU)
	if sku == "" {
		sku = "AMS-" + strings.ToUpper(id[:6])
	}
	lead := 3
	if data.LeadTimeDays != nil && *data.LeadTimeDays >= 1 {
		lead = *data.LeadTimeDays
	}
	weight := 150
	if data.WeightGrams != nil && *data.WeightGrams >= 1 {
		weight = *data.WeightGrams
	}
	isCust := true
	if data.IsCustomizable != nil {
		isCust = *data.IsCustomizable
	}
	active := true
	if data.Active != nil {
		active = *data.Active
	}
	preset := data.PreviewPreset
	if preset == "" {
		preset = "nameplate"
	}

	tx, err := conn.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.Exec(`
		INSERT INTO products (
			id, category_id, name, slug, short_description, description,
			base_price_paise, compare_at_price_paise, sku, lead_time_days, weight_grams,
			is_customizable, show_3d_preview, is_cultural, cultural_tradition, preview_preset, featured, active,
			seo_title, seo_description, instagram_post_url, instagram_media_id, meta_catalog_item_id,
			created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		id, data.CategoryID, data.Name, slug, strings.TrimSpace(data.ShortDescription), strings.TrimSpace(data.Description),
		*data.BasePricePaise, data.CompareAtPricePaise, sku, lead, weight,
		db.BoolToInt(isCust), db.BoolToInt(data.Show3dPreview != nil && *data.Show3dPreview),
		db.BoolToInt(data.IsCultural != nil && *data.IsCultural), strings.TrimSpace(data.CulturalTradition), preset,
		db.BoolToInt(data.Featured != nil && *data.Featured), db.BoolToInt(active),
		strings.TrimSpace(data.SeoTitle), strings.TrimSpace(data.SeoDescription),
		strings.TrimSpace(data.InstagramPostUrl), strings.TrimSpace(data.InstagramMediaId),
		strings.TrimSpace(data.MetaCatalogItemId), now, now,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	for idx, img := range data.Images {
		alt := strings.TrimSpace(img.Alt)
		if alt == "" {
			alt = data.Name
		}
		_, _ = tx.Exec(`INSERT INTO product_images (id, product_id, url, alt, color_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
			uuid.NewString(), id, strings.TrimSpace(img.URL), alt, img.ColorID, idx)
	}
	for idx, v := range data.Variants {
		wG := 150
		if v.WeightGrams != nil {
			wG = *v.WeightGrams
		}
		inStk := true
		if v.InStock != nil {
			inStk = *v.InStock
		}
		_, _ = tx.Exec(`INSERT INTO product_variants (id, product_id, name, sku, price_delta_paise, dimensions_mm, weight_grams, in_stock, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			uuid.NewString(), id, strings.TrimSpace(v.Name), strings.TrimSpace(v.SKU), v.PriceDeltaPaise, strings.TrimSpace(v.DimensionsMm), wG, db.BoolToInt(inStk), idx)
	}
	for idx, o := range data.CustomOptions {
		fk := strings.ReplaceAll(httpx.Slugify(o.FieldKey), "-", "_")
		if fk == "" {
			fk = "option"
		}
		chJSON, _ := json.Marshal(o.Choices)
		if o.Choices == nil {
			chJSON = []byte("[]")
		}
		_, _ = tx.Exec(`INSERT INTO product_custom_options (id, product_id, field_key, label, field_type, required, placeholder, help_text, max_length, price_delta_paise, choices_json, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			uuid.NewString(), id, fk, strings.TrimSpace(o.Label), o.FieldType, db.BoolToInt(o.Required), strings.TrimSpace(o.Placeholder), strings.TrimSpace(o.HelpText), o.MaxLength, o.PriceDeltaPaise, string(chJSON), idx)
	}
	for _, cid := range data.ColorIds {
		_, _ = tx.Exec(`INSERT OR IGNORE INTO product_colors (id, product_id, color_id) VALUES (?, ?, ?)`, uuid.NewString(), id, cid)
	}

	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id, "slug": slug})
}
