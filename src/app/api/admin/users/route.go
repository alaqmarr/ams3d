package route

import (
	"net/http"
	"net/mail"
	"strings"
	"time"

	"ams3d/internal/auth"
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
	rows, err := conn.Query(`SELECT id, name, email, role, created_at FROM users ORDER BY created_at ASC`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, email, role string
		var cSec int64
		if rows.Scan(&id, &name, &email, &role, &cSec) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "email": email, "role": role,
				"createdAt": db.UnixToISO(cSec),
			})
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"users": list})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	emailNorm := strings.ToLower(strings.TrimSpace(body.Email))
	if body.Role == "" {
		body.Role = "admin"
	}
	if len(body.Name) < 2 || len(body.Password) < 8 || (body.Role != "admin" && body.Role != "super_admin") {
		httpx.WriteError(w, http.StatusBadRequest, "Check user name, valid email, and password (min 8 chars).")
		return
	}
	if _, err := mail.ParseAddress(emailNorm); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Check user name, valid email, and password (min 8 chars).")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var existingID string
	if conn.QueryRow(`SELECT id FROM users WHERE email = ?`, emailNorm).Scan(&existingID) == nil && existingID != "" {
		httpx.WriteError(w, http.StatusConflict, "An admin with that email already exists.")
		return
	}

	hash, err := crypto.HashPassword(body.Password)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	id := uuid.NewString()
	now := time.Now().Unix()
	_, err = conn.Exec(`INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		id, body.Name, emailNorm, hash, body.Role, now)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"user": map[string]any{
			"id": id, "name": body.Name, "email": emailNorm, "role": body.Role,
			"createdAt": db.UnixToISO(now),
		},
	})
}
