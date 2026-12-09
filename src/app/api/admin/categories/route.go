package route

import (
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
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rows, err := conn.Query(`SELECT id, name, slug, description, image_url, sort_order, active, created_at FROM categories ORDER BY sort_order ASC, name ASC`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]catalog.CategoryRow, 0)
	for rows.Next() {
		var c catalog.CategoryRow
		var actInt int
		var cSec int64
		if rows.Scan(&c.ID, &c.Name, &c.Slug, &c.Description, &c.ImageUrl, &c.SortOrder, &actInt, &cSec) == nil {
			c.Active = actInt != 0
			c.CreatedAt = db.UnixToISO(cSec)
			list = append(list, c)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"categories": list})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Name        string `json:"name"`
		Slug        string `json:"slug"`
		Description string `json:"description"`
		ImageUrl    string `json:"imageUrl"`
		SortOrder   int    `json:"sortOrder"`
		Active      *bool  `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 128<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid category data")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	if len(body.Name) < 2 || len(body.Name) > 100 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid category data")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	id := uuid.NewString()
	slugSrc := strings.TrimSpace(body.Slug)
	if slugSrc == "" {
		slugSrc = body.Name
	}
	slug := httpx.Slugify(slugSrc)
	if slug == "" {
		slug = id[:8]
	}
	var existing string
	if conn.QueryRow(`SELECT id FROM categories WHERE slug = ?`, slug).Scan(&existing) == nil && existing != "" {
		slug += "-" + crypto.RandomHex(2)
	}
	active := true
	if body.Active != nil {
		active = *body.Active
	}

	_, err = conn.Exec(`
		INSERT INTO categories (id, name, slug, description, image_url, sort_order, active, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`, id, body.Name, slug, strings.TrimSpace(body.Description), strings.TrimSpace(body.ImageUrl), body.SortOrder, db.BoolToInt(active), time.Now().Unix())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
