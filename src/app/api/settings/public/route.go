package route

import (
	"net/http"

	"ams3d/internal/httpx"
	"ams3d/internal/settings"
)

func GET(w http.ResponseWriter, r *http.Request) {
	cfg, err := settings.GetSiteConfig(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"config": cfg})
}
