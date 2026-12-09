package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Status     *string `json:"status"`
		AdminNotes *string `json:"adminNotes"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid inquiry update")
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var curStatus, curNotes string
	if err := conn.QueryRow(`SELECT status, admin_notes FROM custom_inquiries WHERE id = ?`, id).Scan(&curStatus, &curNotes); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Inquiry not found")
		return
	}
	if body.Status != nil {
		switch *body.Status {
		case "new", "quoted", "accepted", "archived":
			curStatus = *body.Status
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Invalid inquiry update")
			return
		}
	}
	if body.AdminNotes != nil {
		curNotes = strings.TrimSpace(*body.AdminNotes)
	}
	_, _ = conn.Exec(`UPDATE custom_inquiries SET status = ?, admin_notes = ? WHERE id = ?`, curStatus, curNotes, id)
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
	_, _ = conn.Exec(`DELETE FROM custom_inquiries WHERE id = ?`, id)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
