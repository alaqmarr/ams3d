package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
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
	rows, err := conn.Query(`
		SELECT id, name, email, phone, project_title, description, preferred_material, preferred_color, quantity, reference_file_url, pincode, status, admin_notes, created_at
		FROM custom_inquiries ORDER BY created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, email, phone, title, desc, mat, col, refURL, pin, status, notes string
		var qty int
		var cSec int64
		if rows.Scan(&id, &name, &email, &phone, &title, &desc, &mat, &col, &qty, &refURL, &pin, &status, &notes, &cSec) == nil {
			list = append(list, map[string]any{
				"id": id, "name": name, "email": email, "phone": phone,
				"projectTitle": title, "description": desc, "preferredMaterial": mat,
				"preferredColor": col, "quantity": qty, "referenceFileUrl": refURL,
				"pincode": pin, "status": status, "adminNotes": notes,
				"createdAt": db.UnixToISO(cSec),
			})
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"inquiries": list})
}

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		ID         string  `json:"id"`
		Status     *string `json:"status"`
		AdminNotes *string `json:"adminNotes"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil || body.ID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid inquiry update")
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var curStatus, curNotes string
	if err := conn.QueryRow(`SELECT status, admin_notes FROM custom_inquiries WHERE id = ?`, body.ID).Scan(&curStatus, &curNotes); err != nil {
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
	_, _ = conn.Exec(`UPDATE custom_inquiries SET status = ?, admin_notes = ? WHERE id = ?`, curStatus, curNotes, body.ID)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
