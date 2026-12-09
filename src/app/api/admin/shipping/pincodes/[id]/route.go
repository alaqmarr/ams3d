package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Pattern         string `json:"pattern"`
		City            string `json:"city"`
		State           string `json:"state"`
		Zone            string `json:"zone"`
		ExtraFeePaise   int    `json:"extraFeePaise"`
		EtaDaysOverride *int   `json:"etaDaysOverride"`
		CodAvailable    *bool  `json:"codAvailable"`
		Active          *bool  `json:"active"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid pin code rule")
		return
	}
	body.Pattern = strings.TrimSpace(body.Pattern)
	body.Zone = strings.TrimSpace(body.Zone)
	if body.Zone == "" {
		body.Zone = "National"
	}
	if body.Pattern == "" || body.ExtraFeePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid pin code rule")
		return
	}
	cod := true
	if body.CodAvailable != nil {
		cod = *body.CodAvailable
	}
	act := true
	if body.Active != nil {
		act = *body.Active
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, err = conn.Exec(`
		UPDATE serviceable_pincodes SET pattern = ?, city = ?, state = ?, zone = ?, extra_fee_paise = ?, eta_days_override = ?, cod_available = ?, active = ? WHERE id = ?
	`, body.Pattern, strings.TrimSpace(body.City), strings.TrimSpace(body.State), body.Zone, body.ExtraFeePaise, body.EtaDaysOverride, db.BoolToInt(cod), db.BoolToInt(act), id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, _ = conn.Exec(`DELETE FROM serviceable_pincodes WHERE id = ?`, id)
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
