package route

import (
	"encoding/json"
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/settings"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	cfg, err := settings.GetSiteConfig(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"config": cfg})
}

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var rawSections map[string]json.RawMessage
	if err := httpx.DecodeJSON(w, r, &rawSections, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	updated, err := settings.MergeAndSaveSiteConfig(r.Context(), rawSections)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "config": updated})
}
