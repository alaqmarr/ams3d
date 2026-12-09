package route

import (
	"net/http"
	"net/mail"
	"strings"
	"time"

	"ams3d/internal/analytics"
	"ams3d/internal/cache"
	"ams3d/internal/db"
	"ams3d/internal/httpx"

	"github.com/google/uuid"
)

func POST(w http.ResponseWriter, r *http.Request) {
	ip := httpx.ClientIP(r)
	allowed, _ := cache.RateLimitCheck(r.Context(), "inquiry:"+ip, 10, 300)
	if !allowed {
		httpx.WriteError(w, http.StatusTooManyRequests, "Too many quote requests. Please wait a few minutes.")
		return
	}

	var body struct {
		Name              string `json:"name"`
		Email             string `json:"email"`
		Phone             string `json:"phone"`
		ProjectTitle      string `json:"projectTitle"`
		Description       string `json:"description"`
		PreferredMaterial string `json:"preferredMaterial"`
		PreferredColor    string `json:"preferredColor"`
		Quantity          *int   `json:"quantity"`
		ReferenceFileUrl  string `json:"referenceFileUrl"`
		Pincode           string `json:"pincode"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 256<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}

	body.Name = strings.TrimSpace(body.Name)
	body.Email = strings.TrimSpace(body.Email)
	body.Phone = strings.TrimSpace(body.Phone)
	body.ProjectTitle = strings.TrimSpace(body.ProjectTitle)
	body.Description = strings.TrimSpace(body.Description)
	qty := 1
	if body.Quantity != nil {
		qty = *body.Quantity
	}

	if len(body.Name) < 2 || len(body.ProjectTitle) < 3 || len(body.Description) < 10 || qty < 1 || qty > 10000 {
		httpx.WriteError(w, http.StatusBadRequest, "Please fill in your name, email, project title, and brief.")
		return
	}
	if _, err := mail.ParseAddress(body.Email); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Please fill in your name, email, project title, and brief.")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	id := uuid.NewString()
	_, err = conn.Exec(`
		INSERT INTO custom_inquiries (id, name, email, phone, project_title, description, preferred_material, preferred_color, quantity, reference_file_url, pincode, status, admin_notes, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', '', ?)
	`, id, body.Name, body.Email, body.Phone, body.ProjectTitle, body.Description, strings.TrimSpace(body.PreferredMaterial), strings.TrimSpace(body.PreferredColor), qty, strings.TrimSpace(body.ReferenceFileUrl), strings.TrimSpace(body.Pincode), time.Now().Unix())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	_ = analytics.RecordEvent(r.Context(), analytics.EventInput{
		EventType: "custom_inquiry",
		Host:      r.Host,
		Path:      "/custom-order",
		ClientIP:  ip,
		UserAgent: r.Header.Get("User-Agent"),
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
