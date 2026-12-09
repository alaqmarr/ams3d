package route

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/httpx"
)

type geoSearchItem struct {
	DisplayName string  `json:"displayName"`
	Lat         float64 `json:"lat"`
	Lng         float64 `json:"lng"`
	City        string  `json:"city"`
	State       string  `json:"state"`
	Pincode     string  `json:"pincode"`
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}

func GET(w http.ResponseWriter, r *http.Request) {
	ip := httpx.ClientIP(r)
	allowed, _ := cache.RateLimitCheck(r.Context(), "geo-search:"+ip, 30, 60)
	if !allowed {
		httpx.WriteError(w, http.StatusTooManyRequests, "Too many location searches. Please wait a moment.")
		return
	}

	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if len(q) < 3 {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": make([]geoSearchItem, 0)})
		return
	}

	cacheKey := "geo:search:" + strings.ToLower(q)
	if cached, ok := cache.Get[[]geoSearchItem](r.Context(), cacheKey); ok && cached != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": cached})
		return
	}

	u, _ := url.Parse("https://nominatim.openstreetmap.org/search")
	nq := u.Query()
	nq.Set("q", q)
	nq.Set("format", "jsonv2")
	nq.Set("addressdetails", "1")
	nq.Set("limit", "5")
	u.RawQuery = nq.Encode()

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, u.String(), nil)
	if err != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": make([]geoSearchItem, 0)})
		return
	}
	req.Header.Set("User-Agent", "AMS3DPrinting/1.0 (RapidShift Labs Storefront)")
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": make([]geoSearchItem, 0)})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": make([]geoSearchItem, 0)})
		return
	}

	var raw []struct {
		DisplayName string `json:"display_name"`
		Lat         string `json:"lat"`
		Lon         string `json:"lon"`
		Address     struct {
			City          string `json:"city"`
			Town          string `json:"town"`
			Village       string `json:"village"`
			StateDistrict string `json:"state_district"`
			State         string `json:"state"`
			Postcode      string `json:"postcode"`
		} `json:"address"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": make([]geoSearchItem, 0)})
		return
	}

	results := make([]geoSearchItem, 0, len(raw))
	for _, item := range raw {
		latF, _ := strconv.ParseFloat(item.Lat, 64)
		lngF, _ := strconv.ParseFloat(item.Lon, 64)
		results = append(results, geoSearchItem{
			DisplayName: item.DisplayName,
			Lat:         latF,
			Lng:         lngF,
			City:        firstNonEmpty(item.Address.City, item.Address.Town, item.Address.Village, item.Address.StateDistrict),
			State:       item.Address.State,
			Pincode:     item.Address.Postcode,
		})
	}

	cache.Set(r.Context(), cacheKey, results, time.Hour)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"results": results})
}
