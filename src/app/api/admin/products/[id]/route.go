package route

import (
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

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	product, err := catalog.GetProductByID(id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if product == nil {
		httpx.WriteError(w, http.StatusNotFound, "Product not found")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"product": product})
}

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var existingSlug string
	if err := conn.QueryRow(`SELECT slug FROM products WHERE id = ?`, id).Scan(&existingSlug); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Product not found")
		return
	}

	var data struct {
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
	if err := httpx.DecodeJSON(w, r, &data, 2<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	data.Name = strings.TrimSpace(data.Name)
	if len(data.Name) < 2 || data.BasePricePaise == nil || *data.BasePricePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid product data")
		return
	}

	slugSrc := strings.TrimSpace(data.Slug)
	if slugSrc == "" {
		slugSrc = data.Name
	}
	slug := httpx.Slugify(slugSrc)
	if slug == "" {
		slug = existingSlug
	}
	var conflictID string
	if conn.QueryRow(`SELECT id FROM products WHERE slug = ?`, slug).Scan(&conflictID) == nil && conflictID != id {
		slug += "-" + crypto.RandomHex(2)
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
	now := time.Now().Unix()

	tx, err := conn.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.Exec(`
		UPDATE products SET
			category_id = ?, name = ?, slug = ?, short_description = ?, description = ?,
			base_price_paise = ?, compare_at_price_paise = ?, sku = ?, lead_time_days = ?, weight_grams = ?,
			is_customizable = ?, show_3d_preview = ?, is_cultural = ?, cultural_tradition = ?, preview_preset = ?, featured = ?, active = ?,
			seo_title = ?, seo_description = ?, instagram_post_url = ?, instagram_media_id = ?, meta_catalog_item_id = ?,
			updated_at = ?
		WHERE id = ?
	`,
		data.CategoryID, data.Name, slug, strings.TrimSpace(data.ShortDescription), strings.TrimSpace(data.Description),
		*data.BasePricePaise, data.CompareAtPricePaise, strings.TrimSpace(data.SKU), lead, weight,
		db.BoolToInt(isCust), db.BoolToInt(data.Show3dPreview != nil && *data.Show3dPreview),
		db.BoolToInt(data.IsCultural != nil && *data.IsCultural), strings.TrimSpace(data.CulturalTradition), preset,
		db.BoolToInt(data.Featured != nil && *data.Featured), db.BoolToInt(active),
		strings.TrimSpace(data.SeoTitle), strings.TrimSpace(data.SeoDescription),
		strings.TrimSpace(data.InstagramPostUrl), strings.TrimSpace(data.InstagramMediaId),
		strings.TrimSpace(data.MetaCatalogItemId), now, id,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	_, _ = tx.Exec(`DELETE FROM product_images WHERE product_id = ?`, id)
	_, _ = tx.Exec(`DELETE FROM product_variants WHERE product_id = ?`, id)
	_, _ = tx.Exec(`DELETE FROM product_custom_options WHERE product_id = ?`, id)
	_, _ = tx.Exec(`DELETE FROM product_colors WHERE product_id = ?`, id)

	for idx, img := range data.Images {
		alt := strings.TrimSpace(img.Alt)
		if alt == "" {
			alt = data.Name
		}
		_, _ = tx.Exec(`INSERT INTO product_images (id, product_id, url, alt, color_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
			uuid.NewString(), id, strings.TrimSpace(img.URL), alt, img.ColorID, idx)
	}
	for idx, v := range data.Variants {
		vid := strings.TrimSpace(v.ID)
		if vid == "" {
			vid = uuid.NewString()
		}
		wG := 150
		if v.WeightGrams != nil {
			wG = *v.WeightGrams
		}
		inStk := true
		if v.InStock != nil {
			inStk = *v.InStock
		}
		_, _ = tx.Exec(`INSERT INTO product_variants (id, product_id, name, sku, price_delta_paise, dimensions_mm, weight_grams, in_stock, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			vid, id, strings.TrimSpace(v.Name), strings.TrimSpace(v.SKU), v.PriceDeltaPaise, strings.TrimSpace(v.DimensionsMm), wG, db.BoolToInt(inStk), idx)
	}
	for idx, o := range data.CustomOptions {
		oid := strings.TrimSpace(o.ID)
		if oid == "" {
			oid = uuid.NewString()
		}
		fk := strings.ReplaceAll(httpx.Slugify(o.FieldKey), "-", "_")
		if fk == "" {
			fk = "option"
		}
		chJSON, _ := json.Marshal(o.Choices)
		if o.Choices == nil {
			chJSON = []byte("[]")
		}
		_, _ = tx.Exec(`INSERT INTO product_custom_options (id, product_id, field_key, label, field_type, required, placeholder, help_text, max_length, price_delta_paise, choices_json, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			oid, id, fk, strings.TrimSpace(o.Label), o.FieldType, db.BoolToInt(o.Required), strings.TrimSpace(o.Placeholder), strings.TrimSpace(o.HelpText), o.MaxLength, o.PriceDeltaPaise, string(chJSON), idx)
	}
	for _, cid := range data.ColorIds {
		_, _ = tx.Exec(`INSERT OR IGNORE INTO product_colors (id, product_id, color_id) VALUES (?, ?, ?)`, uuid.NewString(), id, cid)
	}

	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "id": id, "slug": slug})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, _ = conn.Exec(`DELETE FROM products WHERE id = ?`, id)
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
