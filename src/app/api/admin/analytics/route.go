package route

import (
	"net/http"
	"strings"

	"ams3d/internal/analytics"
	"ams3d/internal/auth"
	"ams3d/internal/httpx"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	q := r.URL.Query()
	filter := analytics.DashboardFilter{
		Range:       strings.TrimSpace(q.Get("range")),
		MicrositeID: strings.TrimSpace(q.Get("micrositeId")),
	}
	if filter.Range == "" {
		filter.Range = "7d"
	}

	if strings.EqualFold(q.Get("format"), "csv") {
		csvData, err := analytics.ExportCSV(r.Context(), filter)
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="ams3d-analytics-`+filter.Range+`.csv"`)
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(csvData))
		return
	}

	dash, err := analytics.QueryDashboard(r.Context(), filter)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, dash)
}
