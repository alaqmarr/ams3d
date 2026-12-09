package route

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/promotions"

	"github.com/google/uuid"
)

func parseOptionalTime(raw *string) sql.NullInt64 {
	if raw == nil {
		return sql.NullInt64{}
	}
	s := strings.TrimSpace(*raw)
	if s == "" {
		return sql.NullInt64{}
	}
	for _, layout := range []string{time.RFC3339, "2006-01-02T15:04", "2006-01-02 15:04:05", "2006-01-02"} {
		if t, err := time.Parse(layout, s); err == nil {
			return sql.NullInt64{Int64: t.Unix(), Valid: true}
		}
	}
	return sql.NullInt64{}
}

func toNullInt(p *int) sql.NullInt64 {
	if p == nil || *p <= 0 {
		return sql.NullInt64{}
	}
	return sql.NullInt64{Int64: int64(*p), Valid: true}
}

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	coupons, err := promotions.GetAllCoupons()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"coupons": coupons})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	var body struct {
		Code                  string   `json:"code"`
		Title                 string   `json:"title"`
		Description           string   `json:"description"`
		DiscountType          string   `json:"discountType"`
		DiscountValue         int      `json:"discountValue"`
		MaxDiscountPaise      *int     `json:"maxDiscountPaise"`
		MinOrderPaise         int      `json:"minOrderPaise"`
		StartsAt              *string  `json:"startsAt"`
		EndsAt                *string  `json:"endsAt"`
		MaxTotalUses          *int     `json:"maxTotalUses"`
		MaxUsesPerUser        *int     `json:"maxUsesPerUser"`
		FirstOrderOnly        bool     `json:"firstOrderOnly"`
		CulturalOnly          bool     `json:"culturalOnly"`
		ApplicableCategoryIDs []string `json:"applicableCategoryIds"`
		ApplicableProductIDs  []string `json:"applicableProductIds"`
		AutoApply             bool     `json:"autoApply"`
		ShowInCheckout        *bool    `json:"showInCheckout"`
		Active                *bool    `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 256<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	code := promotions.NormalizeCode(body.Code)
	if len(code) < 2 {
		httpx.WriteError(w, http.StatusBadRequest, "Coupon code must be at least 2 characters")
		return
	}
	title := strings.TrimSpace(body.Title)
	if title == "" {
		title = code
	}
	dtype := strings.TrimSpace(body.DiscountType)
	switch dtype {
	case "percent", "fixed", "free_shipping":
	default:
		dtype = "percent"
	}
	if dtype == "percent" && (body.DiscountValue < 1 || body.DiscountValue > 100) {
		httpx.WriteError(w, http.StatusBadRequest, "Percent discount must be between 1 and 100")
		return
	}
	if dtype == "fixed" && body.DiscountValue < 100 {
		httpx.WriteError(w, http.StatusBadRequest, "Fixed discount must be at least ₹1")
		return
	}
	if dtype == "free_shipping" {
		body.DiscountValue = 0
	}

	catJSON, _ := json.Marshal(body.ApplicableCategoryIDs)
	if body.ApplicableCategoryIDs == nil {
		catJSON = []byte("[]")
	}
	prodJSON, _ := json.Marshal(body.ApplicableProductIDs)
	if body.ApplicableProductIDs == nil {
		prodJSON = []byte("[]")
	}
	showChk := true
	if body.ShowInCheckout != nil {
		showChk = *body.ShowInCheckout
	}
	act := true
	if body.Active != nil {
		act = *body.Active
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	var existing string
	if conn.QueryRow(`SELECT id FROM coupons WHERE UPPER(code) = ?`, code).Scan(&existing) == nil && existing != "" {
		httpx.WriteError(w, http.StatusConflict, "A coupon with this code already exists")
		return
	}

	id := uuid.NewString()
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO coupons (
			id, code, title, description, discount_type, discount_value,
			max_discount_paise, min_order_paise, starts_at, ends_at,
			max_total_uses, used_count, max_uses_per_user,
			first_order_only, cultural_only, applicable_category_ids_json, applicable_product_ids_json,
			auto_apply, show_in_checkout, active, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		id, code, title, strings.TrimSpace(body.Description), dtype, body.DiscountValue,
		toNullInt(body.MaxDiscountPaise), max(0, body.MinOrderPaise),
		parseOptionalTime(body.StartsAt), parseOptionalTime(body.EndsAt),
		toNullInt(body.MaxTotalUses), toNullInt(body.MaxUsesPerUser),
		db.BoolToInt(body.FirstOrderOnly), db.BoolToInt(body.CulturalOnly),
		string(catJSON), string(prodJSON),
		db.BoolToInt(body.AutoApply), db.BoolToInt(showChk), db.BoolToInt(act),
		now, now,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	promotions.InvalidatePromoCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id, "code": code})
}
