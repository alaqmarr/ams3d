package maps

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"ams3d/internal/crypto"
	"ams3d/internal/db"
)

const mapsSecretKey = "carto_api_key"

// Status matches getMaskedMapsStatus() from src/lib/maps.ts.
type Status struct {
	Configured bool   `json:"configured"`
	MaskedKey  string `json:"maskedKey"`
}

// GetCartoApiKey resolves CARTO API key from encrypted SQLite secret or env var.
func GetCartoApiKey() string {
	conn, err := db.GetDB()
	if err == nil {
		var enc string
		if err := conn.QueryRow(`SELECT encrypted_value FROM integration_secrets WHERE key = ?`, mapsSecretKey).Scan(&enc); err == nil && enc != "" {
			if dec, err := crypto.DecryptSecret(enc); err == nil {
				if trimmed := strings.TrimSpace(dec); trimmed != "" {
					return trimmed
				}
			}
		}
	}
	return strings.TrimSpace(os.Getenv("CARTO_API_KEY"))
}

// GetMaskedMapsStatus returns masked key state for admin integrations UI.
func GetMaskedMapsStatus() Status {
	key := GetCartoApiKey()
	if key == "" {
		return Status{Configured: false, MaskedKey: ""}
	}
	return Status{Configured: true, MaskedKey: crypto.MaskSecret(key)}
}

// SaveCartoApiKey encrypts and persists the CARTO API key in integration_secrets.
func SaveCartoApiKey(apiKey string) error {
	trimmed := strings.TrimSpace(apiKey)
	existing := GetCartoApiKey()
	finalKey := trimmed
	if strings.Contains(trimmed, "•") && existing != "" {
		finalKey = existing
	}

	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	if finalKey == "" {
		_, err = conn.Exec(`DELETE FROM integration_secrets WHERE key = ?`, mapsSecretKey)
		return err
	}

	enc, err := crypto.EncryptSecret(finalKey)
	if err != nil {
		return err
	}
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO integration_secrets (key, encrypted_value, updated_at)
		VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at
	`, mapsSecretKey, enc, now)
	return err
}

// TestCartoKey verifies a live tile fetch against CARTO Basemaps.
func TestCartoKey() (bool, string) {
	key := GetCartoApiKey()
	if key == "" {
		return false, "No CARTO Basemaps API key configured."
	}

	client := &http.Client{Timeout: 8 * time.Second}
	u := fmt.Sprintf("https://a.basemaps.cartocdn.com/rastertiles/voyager/15/23447/15165.png?key=%s", url.QueryEscape(key))
	resp, err := client.Get(u)
	if err != nil {
		return false, err.Error()
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return false, fmt.Sprintf("CARTO tile endpoint returned HTTP %d.", resp.StatusCode)
	}
	return true, "CARTO Basemaps tile endpoint authenticated (HTTP 200)."
}
