package route

import (
	"database/sql"
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"

	"github.com/google/uuid"
)

type pincodeInput struct {
	Pattern         string `json:"pattern"`
	City            string `json:"city"`
	State           string `json:"state"`
	Zone            string `json:"zone"`
	ExtraFeePaise   int    `json:"extraFeePaise"`
	EtaDaysOverride *int   `json:"etaDaysOverride"`
	CodAvailable    *bool  `json:"codAvailable"`
	Active          *bool  `json:"active"`
}

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rows, err := conn.Query(`SELECT id, pattern, city, state, zone, extra_fee_paise, eta_days_override, cod_available, active FROM serviceable_pincodes ORDER BY pattern ASC`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	list := make([]map[string]any, 0)
	for rows.Next() {
		var id, pat, city, state, zone string
		var fee, codInt, actInt int
		var eta sql.NullInt64
		if rows.Scan(&id, &pat, &city, &state, &zone, &fee, &eta, &codInt, &actInt) == nil {
			var etaPtr *int
			if eta.Valid {
				v := int(eta.Int64)
				etaPtr = &v
			}
			list = append(list, map[string]any{
				"id": id, "pattern": pat, "city": city, "state": state, "zone": zone,
				"extraFeePaise": fee, "etaDaysOverride": etaPtr,
				"codAvailable": codInt != 0, "active": actInt != 0,
			})
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"pincodes": list})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Rules []pincodeInput `json:"rules"`
		pincodeInput
	}
	if err := httpx.DecodeJSON(w, r, &body, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	if body.Rules != nil {
		if len(body.Rules) == 0 || len(body.Rules) > 500 {
			httpx.WriteError(w, http.StatusBadRequest, "Invalid bulk pin code payload")
			return
		}
		tx, err := conn.Begin()
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		defer func() { _ = tx.Rollback() }()
		added := 0
		for _, rule := range body.Rules {
			pat := strings.TrimSpace(rule.Pattern)
			if pat == "" {
				httpx.WriteError(w, http.StatusBadRequest, "Invalid bulk pin code payload")
				return
			}
			zone := strings.TrimSpace(rule.Zone)
			if zone == "" {
				zone = "National"
			}
			cod := true
			if rule.CodAvailable != nil {
				cod = *rule.CodAvailable
			}
			act := true
			if rule.Active != nil {
				act = *rule.Active
			}
			_, err = tx.Exec(`
				INSERT INTO serviceable_pincodes (id, pattern, city, state, zone, extra_fee_paise, eta_days_override, cod_available, active)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT(pattern) DO UPDATE SET
					city = excluded.city, state = excluded.state, zone = excluded.zone,
					extra_fee_paise = excluded.extra_fee_paise, eta_days_override = excluded.eta_days_override,
					cod_available = excluded.cod_available, active = excluded.active
			`, uuid.NewString(), pat, strings.TrimSpace(rule.City), strings.TrimSpace(rule.State), zone, max(0, rule.ExtraFeePaise), rule.EtaDaysOverride, db.BoolToInt(cod), db.BoolToInt(act))
			if err != nil {
				httpx.WriteError(w, http.StatusInternalServerError, err.Error())
				return
			}
			added++
		}
		if err := tx.Commit(); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "count": added})
		return
	}

	pat := strings.TrimSpace(body.Pattern)
	if pat == "" || len(pat) > 20 || body.ExtraFeePaise < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid pin code rule")
		return
	}
	zone := strings.TrimSpace(body.Zone)
	if zone == "" {
		zone = "National"
	}
	cod := true
	if body.CodAvailable != nil {
		cod = *body.CodAvailable
	}
	act := true
	if body.Active != nil {
		act = *body.Active
	}
	id := uuid.NewString()
	_, err = conn.Exec(`
		INSERT INTO serviceable_pincodes (id, pattern, city, state, zone, extra_fee_paise, eta_days_override, cod_available, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, id, pat, strings.TrimSpace(body.City), strings.TrimSpace(body.State), zone, body.ExtraFeePaise, body.EtaDaysOverride, db.BoolToInt(cod), db.BoolToInt(act))
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	catalog.InvalidateCatalogCaches(r.Context())
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"ok": true, "id": id})
}
