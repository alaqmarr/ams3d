package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/cache"
	"ams3d/internal/httpx"
	"ams3d/internal/maps"
	"ams3d/internal/seed"
	"ams3d/internal/storage"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"r2":    storage.GetMaskedR2Status(),
		"redis": cache.GetRedisHealth(r.Context()),
		"maps":  maps.GetMaskedMapsStatus(),
	})
}

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body storage.R2Credentials
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	if len(strings.TrimSpace(body.AccountId)) < 4 || len(strings.TrimSpace(body.AccessKeyId)) < 4 ||
		len(strings.TrimSpace(body.SecretAccessKey)) < 4 || len(strings.TrimSpace(body.BucketName)) < 2 ||
		!strings.HasPrefix(strings.TrimSpace(body.PublicUrl), "http") {
		httpx.WriteError(w, http.StatusBadRequest, "Please fill in all R2 fields including a valid Public URL.")
		return
	}
	if err := storage.SaveR2Credentials(body); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "r2": storage.GetMaskedR2Status()})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	_ = storage.ClearR2Credentials()
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "r2": storage.GetMaskedR2Status()})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Action string `json:"action"`
		ApiKey string `json:"apiKey"`
	}
	_ = httpx.DecodeJSON(w, r, &body, 64<<10)

	switch body.Action {
	case "test_r2":
		ok, msg := storage.TestR2Connection()
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": ok, "message": msg})
	case "save_maps_key":
		if err := maps.SaveCartoApiKey(body.ApiKey); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "maps": maps.GetMaskedMapsStatus()})
	case "test_maps":
		ok, msg := maps.TestCartoKey()
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": ok, "message": msg})
	case "flush_cache":
		cache.FlushApp(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok":      true,
			"message": "Application cache cleared cleanly.",
			"redis":   cache.GetRedisHealth(r.Context()),
		})
	case "seed_catalog":
		sum, err := seed.SeedStarterCatalog(r.Context())
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "summary": sum})
	default:
		httpx.WriteError(w, http.StatusBadRequest, "Unknown action")
	}
}
