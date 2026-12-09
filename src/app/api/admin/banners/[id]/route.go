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

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Title         *string `json:"title"`
		Badge         *string `json:"badge"`
		CouponCode    *string `json:"couponCode"`
		CtaLabel      *string `json:"ctaLabel"`
		CtaUrl        *string `json:"ctaUrl"`
		Placement     *string `json:"placement"`
		Tone          *string `json:"tone"`
		BgColor       *string `json:"bgColor"`
		TextColor     *string `json:"textColor"`
		StartsAt      *string `json:"startsAt"`
		EndsAt        *string `json:"endsAt"`
		ShowCountdown *bool   `json:"showCountdown"`
		Dismissible   *bool   `json:"dismissible"`
		SortOrder     *int    `json:"sortOrder"`
		Active        *bool   `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 128<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	var title, badge, cCode, ctaLbl, ctaURL, placement, tone, bgCol, txtCol string
	var startsAt, endsAt sql.NullInt64
	var showCD, dism, sortOrd, act int
	err = conn.QueryRow(`
		SELECT title, badge, coupon_code, cta_label, cta_url, placement, tone, bg_color, text_color,
		       starts_at, ends_at, show_countdown, dismissible, sort_order, active
		FROM announcement_banners WHERE id = ?
	`, id).Scan(&title, &badge, &cCode, &ctaLbl, &ctaURL, &placement, &tone, &bgCol, &txtCol, &startsAt, &endsAt, &showCD, &dism, &sortOrd, &act)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Banner not found")
		return
	}

	if body.Title != nil && strings.TrimSpace(*body.Title) != "" {
		title = strings.TrimSpace(*body.Title)
	}
	if body.Badge != nil {
		badge = strings.TrimSpace(*body.Badge)
	}
	if body.CouponCode != nil {
		cCode = promotions.NormalizeCode(*body.CouponCode)
	}
	if body.CtaLabel != nil {
		ctaLbl = strings.TrimSpace(*body.CtaLabel)
	}
	if body.CtaUrl != nil {
		ctaURL = strings.TrimSpace(*body.CtaUrl)
	}
	if body.Placement != nil {
		switch *body.Placement {
		case "top_bar", "hero_strip", "checkout_notice":
			placement = *body.Placement
		}
	}
	if body.Tone != nil {
		switch *body.Tone {
		case "dark", "accent", "emerald", "gold", "custom":
			tone = *body.Tone
		}
	}
	if body.BgColor != nil && strings.TrimSpace(*body.BgColor) != "" {
		bgCol = strings.TrimSpace(*body.BgColor)
	}
	if body.TextColor != nil && strings.TrimSpace(*body.TextColor) != "" {
		txtCol = strings.TrimSpace(*body.TextColor)
	}
	if body.StartsAt != nil {
		startsAt = parseOptionalTime(body.StartsAt)
	}
	if body.EndsAt != nil {
		endsAt = parseOptionalTime(body.EndsAt)
	}
	if body.ShowCountdown != nil {
		showCD = db.BoolToInt(*body.ShowCountdown)
	}
	if body.Dismissible != nil {
		dism = db.BoolToInt(*body.Dismissible)
	}
	if body.SortOrder != nil {
		sortOrd = *body.SortOrder
	}
	if body.Active != nil {
		act = db.BoolToInt(*body.Active)
	}

	_, err = conn.Exec(`
		UPDATE announcement_banners SET
			title = ?, badge = ?, coupon_code = ?, cta_label = ?, cta_url = ?,
			placement = ?, tone = ?, bg_color = ?, text_color = ?,
			starts_at = ?, ends_at = ?, show_countdown = ?, dismissible = ?,
			sort_order = ?, active = ?, updated_at = ?
		WHERE id = ?
	`,
		title, badge, cCode, ctaLbl, ctaURL, placement, tone, bgCol, txtCol,
		startsAt, endsAt, showCD, dism, sortOrd, act, time.Now().Unix(), id,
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
	_, _ = conn.Exec(`DELETE FROM announcement_banners WHERE id = ?`, id)
	promotions.InvalidatePromoCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
