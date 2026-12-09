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
	slugSrc := strings.TrimSpace(body.Slug)
	if slugSrc == "" {
		slugSrc = body.Name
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
		UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, active = ? WHERE id = ?
	`, body.Name, httpx.Slugify(slugSrc), strings.TrimSpace(body.Description), strings.TrimSpace(body.ImageUrl), body.SortOrder, db.BoolToInt(active), id)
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
	_, _ = conn.Exec(`DELETE FROM categories WHERE id = ?`, id)
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
