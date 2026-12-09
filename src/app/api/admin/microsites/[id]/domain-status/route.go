package route

import (
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/microsites"
	"ams3d/internal/settings"
)

func handleCheck(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	ms, err := microsites.GetByID(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ms == nil {
		httpx.WriteError(w, http.StatusNotFound, "Hero page not found")
		return
	}

	cfg, _ := settings.GetSiteConfig(r.Context())
	report, err := microsites.CheckDomainStatus(r.Context(), ms, cfg.Seo.SiteUrl)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"ok":     true,
		"report": report,
	})
}

func GET(w http.ResponseWriter, r *http.Request) {
	handleCheck(w, r)
}

func POST(w http.ResponseWriter, r *http.Request) {
	handleCheck(w, r)
}
