package route

import (
	"database/sql"
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"

	"github.com/google/uuid"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rows, err := conn.Query(`SELECT id, name, code, description, rate_paise, free_above_paise, min_days, max_days, is_pickup, active, sort_order FROM shipping_methods ORDER BY sort_order ASC`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]catalog.ShippingMethodRow, 0)
	for rows.Next() {
		var m catalog.ShippingMethodRow
		var freeAbove sql.NullInt64
		var pInt, aInt int
		if rows.Scan(&m.ID, &m.Name, &m.Code, &m.Description, &m.RatePaise, &freeAbove, &m.MinDays, &m.MaxDays, &pInt, &aInt, &m.SortOrder) == nil {
			if freeAbove.Valid {
				v := int(freeAbove.Int64)
				m.FreeAbovePaise = &v
			}
			m.IsPickup = pInt != 0
			m.Active = aInt != 0
			list = append(list, m)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"methods": list})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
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
	if len(body.Name) < 2 || body.RatePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid shipping method")
		return
	}
	id := uuid.NewString()
	codeSrc := strings.TrimSpace(body.Code)
	if codeSrc == "" {
		codeSrc = body.Name
	}
	code := httpx.Slugify(codeSrc)
	if code == "" {
		code = "ship-" + id[:6]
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
		INSERT INTO shipping_methods (id, name, code, description, rate_paise, free_above_paise, min_days, max_days, is_pickup, active, sort_order)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, id, body.Name, code, strings.TrimSpace(body.Description), body.RatePaise, body.FreeAbovePaise, minD, maxD, db.BoolToInt(body.IsPickup), db.BoolToInt(active), body.SortOrder)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
