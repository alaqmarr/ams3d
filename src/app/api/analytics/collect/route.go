package route

import (
	"net/http"
	"strings"

	"ams3d/internal/analytics"
	"ams3d/internal/httpx"
)

func POST(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("X-AMS3D-Healthcheck") != "" {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	var in analytics.EventInput
	if err := httpx.DecodeJSON(w, r, &in, 32<<10); err != nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if strings.TrimSpace(in.Host) == "" {
		if xfh := strings.TrimSpace(r.Header.Get("X-Forwarded-Host")); xfh != "" {
			in.Host = xfh
		} else {
			in.Host = r.Host
		}
	}
	in.ClientIP = httpx.ClientIP(r)
	in.UserAgent = r.Header.Get("User-Agent")

	_ = analytics.RecordEvent(r.Context(), in)
	w.WriteHeader(http.StatusNoContent)
}
