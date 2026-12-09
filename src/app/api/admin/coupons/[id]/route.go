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

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	redemptions := make([]promotions.CouponRedemption, 0)
	if rows, err := conn.Query(`
		SELECT id, coupon_id, coupon_code, order_id, order_number, customer_email, customer_phone, discount_paise, created_at
		FROM coupon_redemptions WHERE coupon_id = ? ORDER BY created_at DESC LIMIT 200
	`, id); err == nil {
		for rows.Next() {
			var cr promotions.CouponRedemption
			var cSec int64
			if rows.Scan(&cr.ID, &cr.CouponID, &cr.CouponCode, &cr.OrderID, &cr.OrderNumber, &cr.CustomerEmail, &cr.CustomerPhone, &cr.DiscountPaise, &cSec) == nil {
				cr.CreatedAt = db.UnixToISO(cSec)
				redemptions = append(redemptions, cr)
			}
		}
		rows.Close()
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"redemptions": redemptions})
}

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Code                  *string   `json:"code"`
		Title                 *string   `json:"title"`
		Description           *string   `json:"description"`
		DiscountType          *string   `json:"discountType"`
		DiscountValue         *int      `json:"discountValue"`
		MaxDiscountPaise      *int      `json:"maxDiscountPaise"`
		ClearMaxDiscount      bool      `json:"clearMaxDiscount"`
		MinOrderPaise         *int      `json:"minOrderPaise"`
		StartsAt              *string   `json:"startsAt"`
		EndsAt                *string   `json:"endsAt"`
		MaxTotalUses          *int      `json:"maxTotalUses"`
		ClearMaxTotalUses     bool      `json:"clearMaxTotalUses"`
		MaxUsesPerUser        *int      `json:"maxUsesPerUser"`
		ClearMaxUsesPerUser   bool      `json:"clearMaxUsesPerUser"`
		FirstOrderOnly        *bool     `json:"firstOrderOnly"`
		CulturalOnly          *bool     `json:"culturalOnly"`
		ApplicableCategoryIDs *[]string `json:"applicableCategoryIds"`
		ApplicableProductIDs  *[]string `json:"applicableProductIds"`
		AutoApply             *bool     `json:"autoApply"`
		ShowInCheckout        *bool     `json:"showInCheckout"`
		Active                *bool     `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 256<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	var code, title, desc, dtype, catRaw, prodRaw string
	var dVal, minOrd, fOrd, cOnly, autoA, showC, act int
	var maxDisc, startsAt, endsAt, maxTot, maxUsr sql.NullInt64
	err = conn.QueryRow(`
		SELECT code, title, description, discount_type, discount_value, max_discount_paise,
		       min_order_paise, starts_at, ends_at, max_total_uses, max_uses_per_user,
		       first_order_only, cultural_only, applicable_category_ids_json, applicable_product_ids_json,
		       auto_apply, show_in_checkout, active
		FROM coupons WHERE id = ?
	`, id).Scan(
		&code, &title, &desc, &dtype, &dVal, &maxDisc,
		&minOrd, &startsAt, &endsAt, &maxTot, &maxUsr,
		&fOrd, &cOnly, &catRaw, &prodRaw, &autoA, &showC, &act,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Coupon not found")
		return
	}

	if body.Code != nil && len(promotions.NormalizeCode(*body.Code)) >= 2 {
		code = promotions.NormalizeCode(*body.Code)
	}
	if body.Title != nil && strings.TrimSpace(*body.Title) != "" {
		title = strings.TrimSpace(*body.Title)
	}
	if body.Description != nil {
		desc = strings.TrimSpace(*body.Description)
	}
	if body.DiscountType != nil {
		switch *body.DiscountType {
		case "percent", "fixed", "free_shipping":
			dtype = *body.DiscountType
		}
	}
	if body.DiscountValue != nil {
		dVal = max(0, *body.DiscountValue)
	}
	if body.ClearMaxDiscount {
		maxDisc = sql.NullInt64{}
	} else if body.MaxDiscountPaise != nil {
		if *body.MaxDiscountPaise > 0 {
			maxDisc = sql.NullInt64{Int64: int64(*body.MaxDiscountPaise), Valid: true}
		} else {
			maxDisc = sql.NullInt64{}
		}
	}
	if body.MinOrderPaise != nil {
		minOrd = max(0, *body.MinOrderPaise)
	}
	if body.StartsAt != nil {
		startsAt = parseOptionalTime(body.StartsAt)
	}
	if body.EndsAt != nil {
		endsAt = parseOptionalTime(body.EndsAt)
	}
	if body.ClearMaxTotalUses {
		maxTot = sql.NullInt64{}
	} else if body.MaxTotalUses != nil {
		if *body.MaxTotalUses > 0 {
			maxTot = sql.NullInt64{Int64: int64(*body.MaxTotalUses), Valid: true}
		} else {
			maxTot = sql.NullInt64{}
		}
	}
	if body.ClearMaxUsesPerUser {
		maxUsr = sql.NullInt64{}
	} else if body.MaxUsesPerUser != nil {
		if *body.MaxUsesPerUser > 0 {
			maxUsr = sql.NullInt64{Int64: int64(*body.MaxUsesPerUser), Valid: true}
		} else {
			maxUsr = sql.NullInt64{}
		}
	}
	if body.FirstOrderOnly != nil {
		fOrd = db.BoolToInt(*body.FirstOrderOnly)
	}
	if body.CulturalOnly != nil {
		cOnly = db.BoolToInt(*body.CulturalOnly)
	}
	if body.ApplicableCategoryIDs != nil {
		b, _ := json.Marshal(*body.ApplicableCategoryIDs)
		catRaw = string(b)
	}
	if body.ApplicableProductIDs != nil {
		b, _ := json.Marshal(*body.ApplicableProductIDs)
		prodRaw = string(b)
	}
	if body.AutoApply != nil {
		autoA = db.BoolToInt(*body.AutoApply)
	}
	if body.ShowInCheckout != nil {
		showC = db.BoolToInt(*body.ShowInCheckout)
	}
	if body.Active != nil {
		act = db.BoolToInt(*body.Active)
	}

	_, err = conn.Exec(`
		UPDATE coupons SET
			code = ?, title = ?, description = ?, discount_type = ?, discount_value = ?,
			max_discount_paise = ?, min_order_paise = ?, starts_at = ?, ends_at = ?,
			max_total_uses = ?, max_uses_per_user = ?, first_order_only = ?, cultural_only = ?,
			applicable_category_ids_json = ?, applicable_product_ids_json = ?,
			auto_apply = ?, show_in_checkout = ?, active = ?, updated_at = ?
		WHERE id = ?
	`,
		code, title, desc, dtype, dVal, maxDisc, minOrd, startsAt, endsAt,
		maxTot, maxUsr, fOrd, cOnly, catRaw, prodRaw, autoA, showC, act,
		time.Now().Unix(), id,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	promotions.InvalidatePromoCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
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
	_, _ = conn.Exec(`DELETE FROM coupons WHERE id = ?`, id)
	promotions.InvalidatePromoCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
