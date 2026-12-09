package route

import (
	"net/http"

	"ams3d/internal/analytics"
	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/microsites"
	"ams3d/internal/settings"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	list, err := microsites.List(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	cfg, _ := settings.GetSiteConfig(r.Context())
	rootDomain := microsites.RootDomain(cfg.Seo.SiteUrl)
	serverIP := microsites.DetectServerPublicIP(r.Context())
	stats := analytics.GetMicrosite7dStats(r.Context())

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"microsites": list,
		"rootDomain": rootDomain,
		"serverIp":   serverIP,
		"stats7d":    stats,
	})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	var in microsites.UpsertInput
	if err := httpx.DecodeJSON(w, r, &in, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	created, err := microsites.Create(r.Context(), in)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	cfg, _ := settings.GetSiteConfig(r.Context())
	rep, _ := microsites.CheckDomainStatus(r.Context(), created, cfg.Seo.SiteUrl)
	if rep != nil {
		created.LastDomainCheck = rep
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"ok":        true,
		"microsite": created,
	})
}
