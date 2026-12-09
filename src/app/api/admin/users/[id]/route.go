package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/crypto"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Name     *string `json:"name"`
		Role     *string `json:"role"`
		Password *string `json:"password"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var name, role, pwHash string
	if err := conn.QueryRow(`SELECT name, role, password_hash FROM users WHERE id = ?`, id).Scan(&name, &role, &pwHash); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "User not found")
		return
	}

	if body.Name != nil {
		t := strings.TrimSpace(*body.Name)
		if len(t) < 2 {
			httpx.WriteError(w, http.StatusBadRequest, "Invalid fields")
			return
		}
		name = t
	}
	if body.Role != nil {
		if *body.Role != "admin" && *body.Role != "super_admin" {
			httpx.WriteError(w, http.StatusBadRequest, "Invalid fields")
			return
		}
		role = *body.Role
	}
	if body.Password != nil && *body.Password != "" {
		if len(*body.Password) < 8 {
			httpx.WriteError(w, http.StatusBadRequest, "Invalid fields")
			return
		}
		pwHash, err = crypto.HashPassword(*body.Password)
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
	}

	_, err = conn.Exec(`UPDATE users SET name = ?, role = ?, password_hash = ? WHERE id = ?`, name, role, pwHash, id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	sess, ok := auth.RequireAdmin(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	if sess.ID == id {
		httpx.WriteError(w, http.StatusBadRequest, "You cannot delete your own active admin account.")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var total int
	_ = conn.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&total)
	if total <= 1 {
		httpx.WriteError(w, http.StatusBadRequest, "At least one admin account must remain.")
		return
	}

	_, _ = conn.Exec(`DELETE FROM users WHERE id = ?`, id)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
