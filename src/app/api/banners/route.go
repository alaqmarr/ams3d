package route

import (
	"net/http"
	"strings"

	"ams3d/internal/httpx"
	"ams3d/internal/promotions"
)

func GET(w http.ResponseWriter, r *http.Request) {
	placement := strings.TrimSpace(r.URL.Query().Get("placement"))
	banners, err := promotions.GetActiveBanners(r.Context(), placement)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"banners": banners})
}
