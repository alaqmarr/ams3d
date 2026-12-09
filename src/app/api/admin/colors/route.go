package route

import (
	"net/http"
	"regexp"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"

	"github.com/google/uuid"
)

var reHexColor = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rows, err := conn.Query(`SELECT id, name, hex, material_type, finish, surcharge_paise, in_stock, sort_order, created_at FROM filament_colors ORDER BY sort_order ASC, name ASC`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, hex, mat, fin string
		var sur, stockInt, sortOrd int
		var cSec int64
		if rows.Scan(&id, &name, &hex, &mat, &fin, &sur, &stockInt, &sortOrd, &cSec) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "hex": hex, "materialType": mat,
				"finish": fin, "surchargePaise": sur, "inStock": stockInt != 0,
				"sortOrder": sortOrd, "createdAt": db.UnixToISO(cSec),
			})
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"colors": list})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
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
	id := uuid.NewString()
	_, err = conn.Exec(`
		INSERT INTO filament_colors (id, name, hex, material_type, finish, surcharge_paise, in_stock, sort_order, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, id, body.Name, body.Hex, body.MaterialType, body.Finish, body.SurchargePaise, db.BoolToInt(inStock), body.SortOrder, time.Now().Unix())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
