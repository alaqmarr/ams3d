package route

import (
	"net/http"
	"regexp"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

var reHexColor = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Name           string `json:"name"`
		Hex            string `json:"hex"`
		MaterialType   string `json:"materialType"`
		Finish         string `json:"finish"`
		SurchargePaise int    `json:"surchargePaise"`
		InStock        *bool  `json:"inStock"`
		SortOrder      int    `json:"sortOrder"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid filament color")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	body.MaterialType = strings.TrimSpace(body.MaterialType)
	if body.MaterialType == "" {
		body.MaterialType = "PLA+"
	}
	if body.Finish == "" {
		body.Finish = "matte"
	}
	if len(body.Name) < 2 || !reHexColor.MatchString(body.Hex) || body.SurchargePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid filament color")
		return
	}
	switch body.Finish {
	case "matte", "silk", "glossy", "metallic":
	default:
		httpx.WriteError(w, http.StatusBadRequest, "Invalid filament color")
		return
	}
	inStock := true
	if body.InStock != nil {
		inStock = *body.InStock
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, err = conn.Exec(`
		UPDATE filament_colors SET name = ?, hex = ?, material_type = ?, finish = ?, surcharge_paise = ?, in_stock = ?, sort_order = ? WHERE id = ?
	`, body.Name, body.Hex, body.MaterialType, body.Finish, body.SurchargePaise, db.BoolToInt(inStock), body.SortOrder, id)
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
	_, _ = conn.Exec(`DELETE FROM filament_colors WHERE id = ?`, id)
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
