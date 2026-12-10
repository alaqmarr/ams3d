package pincode

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
)

var (
	reValidInput = regexp.MustCompile(`^[A-Za-z0-9\-\s]{4,10}$`)
	reSixDigits  = regexp.MustCompile(`^\d{6}$`)
)

type ShippingRateOption struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Code        string `json:"code"`
	Description string `json:"description"`
	CostPaise   int    `json:"costPaise"`
	MinDays     int    `json:"minDays"`
	MaxDays     int    `json:"maxDays"`
	IsPickup    bool   `json:"isPickup"`
}

type ValidationResult struct {
	Serviceable     bool                 `json:"serviceable"`
	Pincode         string               `json:"pincode"`
	City            string               `json:"city"`
	State           string               `json:"state"`
	Zone            string               `json:"zone"`
	CodAvailable    bool                 `json:"codAvailable"`
	ExtraFeePaise   int                  `json:"extraFeePaise"`
	EtaDays         *int                 `json:"etaDays"`
	MatchedRule     string               `json:"matchedRule"`
	Message         string               `json:"message"`
	ShippingMethods []ShippingRateOption `json:"shippingMethods"`
}

type pincodeRule struct {
	id, pattern, city, state, zone string
	extraFeePaise                  int
	etaDaysOverride                *int
	codAvailable                   bool
}

func MatchPatternScore(pattern, pin string) int {
	clean := strings.TrimSpace(pattern)
	if clean == pin {
		return 1000
	}
	if clean == "*" {
		return 1
	}
	if strings.HasSuffix(clean, "*") {
		prefix := strings.TrimSuffix(clean, "*")
		if len(prefix) > 0 && strings.HasPrefix(pin, prefix) {
			return 100 + len(prefix)*10
		}
	}
	return -1
}

func lookupIndiaPostCityState(ctx context.Context, pin string) (string, string) {
	if !reSixDigits.MatchString(pin) {
		return "", ""
	}
	type postPlace struct {
		City  string `json:"city"`
		State string `json:"state"`
	}
	cacheKey := "indiapost:" + pin
	if cached, ok := cache.Get[postPlace](ctx, cacheKey); ok {
		return cached.City, cached.State
	}

	cctx, cancel := context.WithTimeout(ctx, 1800*time.Millisecond)
	defer cancel()
	req, err := http.NewRequestWithContext(cctx, http.MethodGet, "https://api.postalpincode.in/pincode/"+pin, nil)
	if err != nil {
		return "", ""
	}
	req.Header.Set("Accept", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", ""
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", ""
	}

	var data []struct {
		Status     string `json:"Status"`
		PostOffice []struct {
			District string `json:"District"`
			State    string `json:"State"`
		} `json:"PostOffice"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return "", ""
	}
	if len(data) > 0 && data[0].Status == "Success" && len(data[0].PostOffice) > 0 {
		res := postPlace{
			City:  data[0].PostOffice[0].District,
			State: data[0].PostOffice[0].State,
		}
		cache.Set(ctx, cacheKey, res, 24*time.Hour)
		return res.City, res.State
	}
	return "", ""
}

// Validate matches validatePincode() in src/lib/pincode.ts.
func Validate(ctx context.Context, rawPin string, subtotalPaise int) (ValidationResult, error) {
	pin := strings.TrimSpace(rawPin)
	if subtotalPaise < 0 {
		subtotalPaise = 0
	}
	emptyMethods := make([]ShippingRateOption, 0)

	if !reValidInput.MatchString(pin) {
		return ValidationResult{
			Serviceable:     false,
			Pincode:         pin,
			Message:         "Enter a valid 6-digit PIN code (e.g. 500015).",
			ShippingMethods: emptyMethods,
		}, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return ValidationResult{ShippingMethods: emptyMethods}, err
	}

	rows, err := conn.Query(`
		SELECT id, pattern, city, state, zone, extra_fee_paise, eta_days_override, cod_available
		FROM serviceable_pincodes
		WHERE active = 1
	`)
	if err != nil {
		return ValidationResult{ShippingMethods: emptyMethods}, err
	}

	var best *pincodeRule
	bestScore := -1
	for rows.Next() {
		var r pincodeRule
		var eta sql.NullInt64
		var codInt int
		if err := rows.Scan(&r.id, &r.pattern, &r.city, &r.state, &r.zone, &r.extraFeePaise, &eta, &codInt); err != nil {
			continue
		}
		if eta.Valid {
			v := int(eta.Int64)
			r.etaDaysOverride = &v
		}
		r.codAvailable = codInt != 0

		score := MatchPatternScore(r.pattern, pin)
		if score > bestScore {
			bestScore = score
			copyRule := r
			best = &copyRule
		}
	}
	rows.Close()

	if best == nil {
		return ValidationResult{
			Serviceable:     false,
			Pincode:         pin,
			Message:         fmt.Sprintf("Delivery is not yet active for PIN code %s. Message on WhatsApp or email for a manual courier quote.", pin),
			ShippingMethods: emptyMethods,
		}, nil
	}

	city := best.city
	state := best.state
	if city == "" || state == "" {
		c, s := lookupIndiaPostCityState(ctx, pin)
		if city == "" {
			city = c
		}
		if state == "" {
			state = s
		}
	}

	methods, err := catalog.GetActiveShippingMethods(ctx)
	if err != nil {
		return ValidationResult{ShippingMethods: emptyMethods}, err
	}

	calculated := make([]ShippingRateOption, 0, len(methods))
	for _, m := range methods {
		if m.Code == "hyperlocal" && (best.etaDaysOverride == nil || *best.etaDaysOverride != 1) {
			continue
		}
		cost := m.RatePaise
		if m.FreeAbovePaise != nil && subtotalPaise >= *m.FreeAbovePaise {
			cost = 0
		}
		if !m.IsPickup && cost > 0 {
			cost += best.extraFeePaise
		}

		minDays := m.MinDays
		maxDays := m.MaxDays
		if !m.IsPickup && best.etaDaysOverride != nil && *best.etaDaysOverride > 0 {
			minDays = max(1, *best.etaDaysOverride)
			maxDays = max(minDays, *best.etaDaysOverride+1)
		}

		calculated = append(calculated, ShippingRateOption{
			ID:          m.ID,
			Name:        m.Name,
			Code:        m.Code,
			Description: m.Description,
			CostPaise:   cost,
			MinDays:     minDays,
			MaxDays:     maxDays,
			IsPickup:    m.IsPickup,
		})
	}

	var placeParts []string
	if city != "" {
		placeParts = append(placeParts, city)
	}
	if state != "" {
		placeParts = append(placeParts, state)
	}
	placeLabel := strings.Join(placeParts, ", ")

	etaText := "Delivery available to this PIN code."
	if best.etaDaysOverride != nil && *best.etaDaysOverride > 0 {
		etaText = fmt.Sprintf("Estimated transit %d to %d days after printing.", *best.etaDaysOverride, *best.etaDaysOverride+1)
	}

	msg := fmt.Sprintf("Deliverable in %s. %s", best.zone, etaText)
	if placeLabel != "" {
		msg = fmt.Sprintf("Deliverable to %s (%s). %s", placeLabel, best.zone, etaText)
	}

	return ValidationResult{
		Serviceable:     true,
		Pincode:         pin,
		City:            city,
		State:           state,
		Zone:            best.zone,
		CodAvailable:    best.codAvailable,
		ExtraFeePaise:   best.extraFeePaise,
		EtaDays:         best.etaDaysOverride,
		MatchedRule:     best.pattern,
		Message:         msg,
		ShippingMethods: calculated,
	}, nil
}
