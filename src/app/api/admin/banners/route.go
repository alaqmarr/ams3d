package route

import (
	"database/sql"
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

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	banners, err := promotions.GetAllBanners()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"banners": banners})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	var body struct {
		Title         string  `json:"title"`
		Badge         string  `json:"badge"`
		CouponCode    string  `json:"couponCode"`
		CtaLabel      string  `json:"ctaLabel"`
		CtaUrl        string  `json:"ctaUrl"`
		Placement     string  `json:"placement"`
		Tone          string  `json:"tone"`
		BgColor       string  `json:"bgColor"`
		TextColor     string  `json:"textColor"`
		StartsAt      *string `json:"startsAt"`
		EndsAt        *string `json:"endsAt"`
		ShowCountdown bool    `json:"showCountdown"`
		Dismissible   *bool   `json:"dismissible"`
		SortOrder     int     `json:"sortOrder"`
		Active        *bool   `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 128<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	body.Title = strings.TrimSpace(body.Title)
	if len(body.Title) < 2 {
		httpx.WriteError(w, http.StatusBadRequest, "Banner headline is required")
		return
	}

	placement := strings.TrimSpace(body.Placement)
	switch placement {
	case "top_bar", "hero_strip", "checkout_notice":
	default:
		placement = "top_bar"
	}
	tone := strings.TrimSpace(body.Tone)
	switch tone {
	case "dark", "accent", "emerald", "gold", "custom":
	default:
		tone = "dark"
	}
	bgColor := strings.TrimSpace(body.BgColor)
	if bgColor == "" {
		bgColor = "#141413"
	}
	textColor := strings.TrimSpace(body.TextColor)
	if textColor == "" {
		textColor = "#FFFFFF"
	}
	dism := true
	if body.Dismissible != nil {
		dism = *body.Dismissible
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

	id := uuid.NewString()
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO announcement_banners (
			id, title, badge, coupon_code, cta_label, cta_url,
			placement, tone, bg_color, text_color,
			starts_at, ends_at, show_countdown, dismissible, sort_order, active,
			created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		id, body.Title, strings.TrimSpace(body.Badge), promotions.NormalizeCode(body.CouponCode),
		strings.TrimSpace(body.CtaLabel), strings.TrimSpace(body.CtaUrl),
		placement, tone, bgColor, textColor,
		parseOptionalTime(body.StartsAt), parseOptionalTime(body.EndsAt),
		db.BoolToInt(body.ShowCountdown), db.BoolToInt(dism), body.SortOrder, db.BoolToInt(act),
		now, now,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	promotions.InvalidatePromoCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
