package route

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"

	"ams3d/internal/httpx"
	"ams3d/internal/maps"
)

var mapSubdomains = [4]string{"a", "b", "c", "d"}

func GET(w http.ResponseWriter, r *http.Request) {
	z, errZ := strconv.Atoi(r.PathValue("z"))
	x, errX := strconv.Atoi(r.PathValue("x"))
	y, errY := strconv.Atoi(r.PathValue("y"))
	if errZ != nil || errX != nil || errY != nil || z < 0 || z > 20 || x < 0 || y < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid tile coordinates")
		return
	}

	rParam := ""
	if r.URL.Query().Get("r") == "@2x" {
		rParam = "@2x"
	}
	idx := x + y
	if idx < 0 {
		idx = -idx
	}
	sub := mapSubdomains[idx%len(mapSubdomains)]

	upstreamURL := fmt.Sprintf("https://%s.basemaps.cartocdn.com/rastertiles/voyager/%d/%d/%d%s.png", sub, z, x, y, rParam)
	if key := maps.GetCartoApiKey(); key != "" {
		upstreamURL += "?key=" + url.QueryEscape(key)
	}

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, upstreamURL, nil)
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "Tile proxy error")
		return
	}
	req.Header.Set("User-Agent", "AMS3DPrinting/1.0 (RapidShift Labs)")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "Tile proxy error")
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		httpx.WriteError(w, resp.StatusCode, "Tile unavailable")
		return
	}

	ct := resp.Header.Get("Content-Type")
	if ct == "" {
		ct = "image/png"
	}
	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800")
	w.WriteHeader(http.StatusOK)
	_, _ = io.Copy(w, resp.Body)
}
