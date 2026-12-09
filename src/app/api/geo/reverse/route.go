package route

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/httpx"
)

type reverseGeoResult struct {
	DisplayName string `json:"displayName"`
	AddressLine string `json:"addressLine"`
	City        string `json:"city"`
	State       string `json:"state"`
	Pincode     string `json:"pincode"`
	Country     string `json:"country"`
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
	allowed, _ := cache.RateLimitCheck(r.Context(), "geo-rev:"+ip, 45, 60)
	if !allowed {
		httpx.WriteError(w, http.StatusTooManyRequests, "Rate limit reached for map reverse lookup.")
		return
	}

	q := r.URL.Query()
	lat, errLat := strconv.ParseFloat(q.Get("lat"), 64)
	lng, errLng := strconv.ParseFloat(q.Get("lng"), 64)
	if errLat != nil || errLng != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid coordinates")
		return
	}

	fallback := reverseGeoResult{
		DisplayName: fmt.Sprintf("%.5f, %.5f", lat, lng),
		Country:     "India",
	}

	key := fmt.Sprintf("geo:rev:%.4f:%.4f", lat, lng)
	if cached, ok := cache.Get[reverseGeoResult](r.Context(), key); ok {
		httpx.WriteJSON(w, http.StatusOK, cached)
		return
	}

	u, _ := url.Parse("https://nominatim.openstreetmap.org/reverse")
	nq := u.Query()
	nq.Set("lat", strconv.FormatFloat(lat, 'f', -1, 64))
	nq.Set("lon", strconv.FormatFloat(lng, 'f', -1, 64))
	nq.Set("format", "jsonv2")
	nq.Set("addressdetails", "1")
	u.RawQuery = nq.Encode()

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, u.String(), nil)
	if err != nil {
		httpx.WriteJSON(w, http.StatusOK, fallback)
		return
	}
	req.Header.Set("User-Agent", "AMS3DPrinting/1.0 (RapidShift Labs Storefront)")
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		httpx.WriteJSON(w, http.StatusOK, fallback)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		httpx.WriteJSON(w, http.StatusOK, fallback)
		return
	}

	var data struct {
		DisplayName string `json:"display_name"`
		Address     struct {
			HouseNumber   string `json:"house_number"`
			Road          string `json:"road"`
			Suburb        string `json:"suburb"`
			Neighbourhood string `json:"neighbourhood"`
			City          string `json:"city"`
			Town          string `json:"town"`
			Village       string `json:"village"`
			StateDistrict string `json:"state_district"`
			State         string `json:"state"`
			Postcode      string `json:"postcode"`
			Country       string `json:"country"`
		} `json:"address"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		httpx.WriteJSON(w, http.StatusOK, fallback)
		return
	}

	addr := data.Address
	var lineParts []string
	for _, s := range []string{addr.HouseNumber, addr.Road, firstNonEmpty(addr.Neighbourhood, addr.Suburb)} {
		if strings.TrimSpace(s) != "" {
			lineParts = append(lineParts, s)
		}
	}

	payload := reverseGeoResult{
		DisplayName: firstNonEmpty(data.DisplayName, fallback.DisplayName),
		AddressLine: strings.Join(lineParts, ", "),
		City:        firstNonEmpty(addr.City, addr.Town, addr.Village, addr.StateDistrict),
		State:       addr.State,
		Pincode:     strings.ReplaceAll(addr.Postcode, " ", ""),
		Country:     firstNonEmpty(addr.Country, "India"),
	}

	cache.Set(r.Context(), key, payload, time.Hour)
	httpx.WriteJSON(w, http.StatusOK, payload)
}
