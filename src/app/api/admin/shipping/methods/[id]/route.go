package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Name           string `json:"name"`
		Code           string `json:"code"`
		Description    string `json:"description"`
		RatePaise      int    `json:"ratePaise"`
		FreeAbovePaise *int   `json:"freeAbovePaise"`
		MinDays        *int   `json:"minDays"`
		MaxDays        *int   `json:"maxDays"`
		IsPickup       bool   `json:"isPickup"`
		Active         *bool  `json:"active"`
		SortOrder      int    `json:"sortOrder"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid shipping method")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	body.Code = httpx.Slugify(body.Code)
	if len(body.Name) < 2 || len(body.Code) < 2 || body.RatePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid shipping method")
		return
	}
	minD := 2
	if body.MinDays != nil {
		minD = *body.MinDays
	}
	maxD := 5
	if body.MaxDays != nil {
		maxD = *body.MaxDays
	}
	active := true
	if body.Active != nil {
		active = *body.Active
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, err = conn.Exec(`
		UPDATE shipping_methods SET name = ?, code = ?, description = ?, rate_paise = ?, free_above_paise = ?, min_days = ?, max_days = ?, is_pickup = ?, active = ?, sort_order = ? WHERE id = ?
	`, body.Name, body.Code, strings.TrimSpace(body.Description), body.RatePaise, body.FreeAbovePaise, minD, maxD, db.BoolToInt(body.IsPickup), db.BoolToInt(active), body.SortOrder, id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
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
	_, _ = conn.Exec(`DELETE FROM shipping_methods WHERE id = ?`, id)
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
