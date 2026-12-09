package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/crypto"
	"ams3d/internal/httpx"
	"ams3d/internal/meta"
	"ams3d/internal/settings"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	status := meta.GetMaskedStatus()
	posts, campaigns, err := meta.ListPostsAndCampaigns(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	cfg, _ := settings.GetSiteConfig(r.Context())
	baseURL := strings.TrimRight(cfg.Seo.SiteUrl, "/")
	if baseURL == "" {
		baseURL = "https://ams4printing.com"
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":    status,
		"posts":     posts,
		"campaigns": campaigns,
		"feedUrl":   baseURL + "/api/feeds/meta-catalog.csv",
	})
}

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body meta.PartialCredsInput
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	if err := meta.SaveCredentials(body); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "status": meta.GetMaskedStatus()})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	_ = meta.ClearCredentials()
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "status": meta.GetMaskedStatus()})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Action string `json:"action"`
	}
	_ = httpx.DecodeJSON(w, r, &body, 64<<10)

	switch body.Action {
	case "test":
		httpx.WriteJSON(w, http.StatusOK, meta.TestConnection(r.Context()))
	case "test_capi":
		cfg, _ := settings.GetSiteConfig(r.Context())
		siteURL := cfg.Seo.SiteUrl
		if siteURL == "" {
			siteURL = "https://ams4printing.com"
		}
		res, err := meta.SendTestPageViewCapi(r.Context(), "test-"+crypto.RandomHex(4), siteURL)
		if err != nil {
			httpx.WriteJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "message": err.Error()})
			return
		}
		res["ok"] = res["sent"]
		httpx.WriteJSON(w, http.StatusOK, res)
	default:
		httpx.WriteError(w, http.StatusBadRequest, "Unknown action")
	}
}
