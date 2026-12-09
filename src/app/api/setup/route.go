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
	"ams3d/internal/seed"
	"ams3d/internal/settings"
	"ams3d/internal/storage"

	"github.com/google/uuid"
)

func GET(w http.ResponseWriter, r *http.Request) {
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"initialized": auth.HasAnyAdmin(conn)})
}

func POST(w http.ResponseWriter, r *http.Request) {
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if auth.HasAnyAdmin(conn) {
		httpx.WriteError(w, http.StatusForbidden, "Setup is already complete. Sign in at /admin/login.")
		return
	}

	var body struct {
		AdminName      string                 `json:"adminName"`
		AdminEmail     string                 `json:"adminEmail"`
		AdminPassword  string                 `json:"adminPassword"`
		BusinessName   string                 `json:"businessName"`
		Tagline        string                 `json:"tagline"`
		ContactEmail   string                 `json:"contactEmail"`
		ContactPhone   string                 `json:"contactPhone"`
		WhatsappNumber string                 `json:"whatsappNumber"`
		AddressLine    string                 `json:"addressLine"`
		City           string                 `json:"city"`
		State          string                 `json:"state"`
		Pincode        string                 `json:"pincode"`
		LogoUrl        string                 `json:"logoUrl"`
		SeedCatalog    *bool                  `json:"seedCatalog"`
		R2             *storage.R2Credentials `json:"r2"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 256<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	body.AdminName = strings.TrimSpace(body.AdminName)
	body.AdminEmail = strings.ToLower(strings.TrimSpace(body.AdminEmail))
	if len(body.AdminName) < 2 || len(body.AdminPassword) < 8 {
		httpx.WriteError(w, http.StatusBadRequest, "Please check all required setup fields.")
		return
	}
	if _, err := mail.ParseAddress(body.AdminEmail); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Please check all required setup fields.")
		return
	}

	pwHash, err := crypto.HashPassword(body.AdminPassword)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	_, err = conn.Exec(`
		INSERT INTO users (id, name, email, password_hash, role, created_at)
		VALUES (?, ?, ?, ?, 'super_admin', ?)
	`, uuid.NewString(), body.AdminName, body.AdminEmail, pwHash, time.Now().Unix())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	def := settings.DefaultSiteConfig()
	if s := strings.TrimSpace(body.BusinessName); s != "" {
		def.Brand.BusinessName = s
	}
	if s := strings.TrimSpace(body.Tagline); s != "" {
		def.Brand.Tagline = s
	}
	if s := strings.TrimSpace(body.LogoUrl); s != "" {
		def.Brand.LogoUrl = s
	}
	if s := strings.TrimSpace(body.ContactEmail); s != "" {
		def.Contact.Email = s
	} else {
		def.Contact.Email = body.AdminEmail
	}
	if s := strings.TrimSpace(body.ContactPhone); s != "" {
		def.Contact.Phone = s
	}
	if s := strings.TrimSpace(body.WhatsappNumber); s != "" {
		def.Contact.WhatsappNumber = s
	}
	if s := strings.TrimSpace(body.AddressLine); s != "" {
		def.Contact.AddressLine = s
	}
	if s := strings.TrimSpace(body.City); s != "" {
		def.Contact.City = s
	}
	if s := strings.TrimSpace(body.State); s != "" {
		def.Contact.State = s
	}
	if s := strings.TrimSpace(body.Pincode); s != "" {
		def.Contact.Pincode = s
	}

	_ = settings.SaveSiteConfigSection(r.Context(), "brand", def.Brand)
	_ = settings.SaveSiteConfigSection(r.Context(), "contact", def.Contact)

	if body.R2 != nil && body.R2.AccountId != "" && body.R2.AccessKeyId != "" && body.R2.SecretAccessKey != "" && body.R2.BucketName != "" && body.R2.PublicUrl != "" {
		_ = storage.SaveR2Credentials(*body.R2)
	}

	var seeded any = nil
	if body.SeedCatalog == nil || *body.SeedCatalog {
		if sum, err := seed.SeedStarterCatalog(r.Context()); err == nil {
			seeded = sum
		}
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"ok":      true,
		"message": "AMS 3D Printing workspace initialized.",
		"seeded":  seeded,
	})
}
