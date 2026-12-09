package promotions

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/db"

	"github.com/google/uuid"
)

const (
	BannersCacheKey = "banners:active:v1"
	CouponsCacheKey = "coupons:public:v1"
)

// Querier abstracts *sql.DB and *sql.Tx so evaluation shares one exact path.
type Querier interface {
	Query(query string, args ...any) (*sql.Rows, error)
	QueryRow(query string, args ...any) *sql.Row
}

type AnnouncementBanner struct {
	ID            string  `json:"id"`
	Title         string  `json:"title"`
	Badge         string  `json:"badge"`
	CouponCode    string  `json:"couponCode"`
	CtaLabel      string  `json:"ctaLabel"`
	CtaUrl        string  `json:"ctaUrl"`
	Placement     string  `json:"placement"`
	Tone          string  `json:"tone"`
	BgColor       string  `json:"bgColor"`
	TextColor     string  `json:"textColor"`
	StartsAt      *string `json:"startsAt"`
	EndsAt        *string `json:"endsAt"`
	ShowCountdown bool    `json:"showCountdown"`
	Dismissible   bool    `json:"dismissible"`
	SortOrder     int     `json:"sortOrder"`
	Active        bool    `json:"active"`
	CreatedAt     string  `json:"createdAt"`
	UpdatedAt     string  `json:"updatedAt"`
}

type Coupon struct {
	ID                    string   `json:"id"`
	Code                  string   `json:"code"`
	Title                 string   `json:"title"`
	Description           string   `json:"description"`
	DiscountType          string   `json:"discountType"`
	DiscountValue         int      `json:"discountValue"`
	MaxDiscountPaise      *int     `json:"maxDiscountPaise"`
	MinOrderPaise         int      `json:"minOrderPaise"`
	StartsAt              *string  `json:"startsAt"`
	EndsAt                *string  `json:"endsAt"`
	MaxTotalUses          *int     `json:"maxTotalUses"`
	UsedCount             int      `json:"usedCount"`
	MaxUsesPerUser        *int     `json:"maxUsesPerUser"`
	FirstOrderOnly        bool     `json:"firstOrderOnly"`
	CulturalOnly          bool     `json:"culturalOnly"`
	ApplicableCategoryIDs []string `json:"applicableCategoryIds"`
	ApplicableProductIDs  []string `json:"applicableProductIds"`
	AutoApply             bool     `json:"autoApply"`
	ShowInCheckout        bool     `json:"showInCheckout"`
	Active                bool     `json:"active"`
	CreatedAt             string   `json:"createdAt"`
	UpdatedAt             string   `json:"updatedAt"`
	RemainingUses         *int     `json:"remainingUses,omitempty"`
}

type CouponRedemption struct {
	ID            string `json:"id"`
	CouponID      string `json:"couponId"`
	CouponCode    string `json:"couponCode"`
	OrderID       string `json:"orderId"`
	OrderNumber   string `json:"orderNumber"`
	CustomerEmail string `json:"customerEmail"`
	CustomerPhone string `json:"customerPhone"`
	DiscountPaise int    `json:"discountPaise"`
	CreatedAt     string `json:"createdAt"`
}

type CartEvalItem struct {
	ProductID      string
	CategoryID     string
	IsCultural     bool
	LineTotalPaise int
}

type EvalResult struct {
	Valid                 bool    `json:"valid"`
	Message               string  `json:"message"`
	Coupon                *Coupon `json:"coupon,omitempty"`
	DiscountPaise         int     `json:"discountPaise"`
	ShippingDiscountPaise int     `json:"shippingDiscountPaise"`
	TotalSavingsPaise     int     `json:"totalSavingsPaise"`
	RequiresIdentityCheck bool    `json:"requiresIdentityCheck"`
}

func NormalizeCode(code string) string {
	return strings.ToUpper(strings.TrimSpace(code))
}

func NormalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func NormalizePhone(phone string) string {
	var digits strings.Builder
	for _, r := range phone {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	s := digits.String()
	if len(s) >= 10 {
		return s[len(s)-10:]
	}
	return s
}

func parseStringSlice(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return make([]string, 0)
	}
	var out []string
	if err := json.Unmarshal([]byte(raw), &out); err != nil || out == nil {
		return make([]string, 0)
	}
	return out
}

func scanBanner(scanner interface{ Scan(...any) error }) (AnnouncementBanner, error) {
	var b AnnouncementBanner
	var startsAt, endsAt sql.NullInt64
	var showCD, dism, act int
	var cSec, uSec int64
	err := scanner.Scan(
		&b.ID, &b.Title, &b.Badge, &b.CouponCode, &b.CtaLabel, &b.CtaUrl,
		&b.Placement, &b.Tone, &b.BgColor, &b.TextColor,
		&startsAt, &endsAt, &showCD, &dism, &b.SortOrder, &act,
		&cSec, &uSec,
	)
	if err != nil {
		return b, err
	}
	b.StartsAt = db.NullUnixToISO(startsAt)
	b.EndsAt = db.NullUnixToISO(endsAt)
	b.ShowCountdown = showCD != 0
	b.Dismissible = dism != 0
	b.Active = act != 0
	b.CreatedAt = db.UnixToISO(cSec)
	b.UpdatedAt = db.UnixToISO(uSec)
	return b, nil
}

const SelectBannerColumns = `
	id, title, badge, coupon_code, cta_label, cta_url,
	placement, tone, bg_color, text_color,
	starts_at, ends_at, show_countdown, dismissible, sort_order, active,
	created_at, updated_at
`

type rawCoupon struct {
	c        Coupon
	startsAt sql.NullInt64
	endsAt   sql.NullInt64
}

func scanCoupon(scanner interface{ Scan(...any) error }) (rawCoupon, error) {
	var rc rawCoupon
	var maxDisc, maxTotal, maxPerUser sql.NullInt64
	var firstOrd, cultOnly, autoApp, showChk, act int
	var catRaw, prodRaw string
	var cSec, uSec int64
	err := scanner.Scan(
		&rc.c.ID, &rc.c.Code, &rc.c.Title, &rc.c.Description,
		&rc.c.DiscountType, &rc.c.DiscountValue, &maxDisc, &rc.c.MinOrderPaise,
		&rc.startsAt, &rc.endsAt, &maxTotal, &rc.c.UsedCount, &maxPerUser,
		&firstOrd, &cultOnly, &catRaw, &prodRaw, &autoApp, &showChk, &act,
		&cSec, &uSec,
	)
	if err != nil {
		return rc, err
	}
	if maxDisc.Valid {
		v := int(maxDisc.Int64)
		rc.c.MaxDiscountPaise = &v
	}
	if maxTotal.Valid {
		v := int(maxTotal.Int64)
		rc.c.MaxTotalUses = &v
		rem := max(0, v-rc.c.UsedCount)
		rc.c.RemainingUses = &rem
	}
	if maxPerUser.Valid {
		v := int(maxPerUser.Int64)
		rc.c.MaxUsesPerUser = &v
	}
	rc.c.StartsAt = db.NullUnixToISO(rc.startsAt)
	rc.c.EndsAt = db.NullUnixToISO(rc.endsAt)
	rc.c.FirstOrderOnly = firstOrd != 0
	rc.c.CulturalOnly = cultOnly != 0
	rc.c.ApplicableCategoryIDs = parseStringSlice(catRaw)
	rc.c.ApplicableProductIDs = parseStringSlice(prodRaw)
	rc.c.AutoApply = autoApp != 0
	rc.c.ShowInCheckout = showChk != 0
	rc.c.Active = act != 0
	rc.c.CreatedAt = db.UnixToISO(cSec)
	rc.c.UpdatedAt = db.UnixToISO(uSec)
	return rc, nil
}

const SelectCouponColumns = `
	id, code, title, description,
	discount_type, discount_value, max_discount_paise, min_order_paise,
	starts_at, ends_at, max_total_uses, used_count, max_uses_per_user,
	first_order_only, cultural_only, applicable_category_ids_json, applicable_product_ids_json,
	auto_apply, show_in_checkout, active, created_at, updated_at
`

// GetAllBanners returns every banner for admin management.
func GetAllBanners() ([]AnnouncementBanner, error) {
	conn, err := db.GetDB()
	if err != nil {
		return make([]AnnouncementBanner, 0), err
	}
	rows, err := conn.Query(`SELECT ` + SelectBannerColumns + ` FROM announcement_banners ORDER BY sort_order ASC, created_at DESC`)
	if err != nil {
		return make([]AnnouncementBanner, 0), err
	}
	defer rows.Close()

	res := make([]AnnouncementBanner, 0)
	for rows.Next() {
		if b, err := scanBanner(rows); err == nil {
			res = append(res, b)
		}
	}
	return res, nil
}

// GetActiveBanners returns scheduled active banners (optionally filtered by placement).
func GetActiveBanners(ctx context.Context, placement string) ([]AnnouncementBanner, error) {
	now := time.Now().Unix()
	var all []AnnouncementBanner
	if cached, ok := cache.Get[[]AnnouncementBanner](ctx, BannersCacheKey); ok && cached != nil {
		all = cached
	} else {
		rowsList, err := GetAllBanners()
		if err != nil {
			return make([]AnnouncementBanner, 0), err
		}
		all = rowsList
		cache.Set(ctx, BannersCacheKey, all, 120*time.Second)
	}

	out := make([]AnnouncementBanner, 0)
	for _, b := range all {
		if !b.Active {
			continue
		}
		if b.StartsAt != nil {
			if t, err := time.Parse(time.RFC3339, *b.StartsAt); err == nil && t.Unix() > now {
				continue
			}
		}
		if b.EndsAt != nil {
			if t, err := time.Parse(time.RFC3339, *b.EndsAt); err == nil && t.Unix() < now {
				continue
			}
		}
		if placement != "" && b.Placement != placement {
			continue
		}
		out = append(out, b)
	}
	return out, nil
}

// GetAllCoupons returns every coupon for admin management.
func GetAllCoupons() ([]Coupon, error) {
	conn, err := db.GetDB()
	if err != nil {
		return make([]Coupon, 0), err
	}
	rows, err := conn.Query(`SELECT ` + SelectCouponColumns + ` FROM coupons ORDER BY created_at DESC`)
	if err != nil {
		return make([]Coupon, 0), err
	}
	defer rows.Close()

	res := make([]Coupon, 0)
	for rows.Next() {
		if rc, err := scanCoupon(rows); err == nil {
			res = append(res, rc.c)
		}
	}
	return res, nil
}

// GetPublicCheckoutCoupons returns live promotional coupons advertised in checkout.
func GetPublicCheckoutCoupons(ctx context.Context) ([]Coupon, error) {
	now := time.Now().Unix()
	var list []Coupon
	if cached, ok := cache.Get[[]Coupon](ctx, CouponsCacheKey); ok && cached != nil {
		list = cached
	} else {
		all, err := GetAllCoupons()
		if err != nil {
			return make([]Coupon, 0), err
		}
		list = all
		cache.Set(ctx, CouponsCacheKey, list, 60*time.Second)
	}

	out := make([]Coupon, 0)
	for _, c := range list {
		if !c.Active || !c.ShowInCheckout {
			continue
		}
		if c.StartsAt != nil {
			if t, err := time.Parse(time.RFC3339, *c.StartsAt); err == nil && t.Unix() > now {
				continue
			}
		}
		if c.EndsAt != nil {
			if t, err := time.Parse(time.RFC3339, *c.EndsAt); err == nil && t.Unix() < now {
				continue
			}
		}
		if c.MaxTotalUses != nil && c.UsedCount >= *c.MaxTotalUses {
			continue
		}
		out = append(out, c)
	}
	return out, nil
}

func formatRupees(paise int) string {
	if paise%100 == 0 {
		return fmt.Sprintf("₹%d", paise/100)
	}
	return fmt.Sprintf("₹%.2f", float64(paise)/100.0)
}

func countUserRedemptions(q Querier, couponID, normEmail, normPhone string) int {
	clauses := make([]string, 0, 2)
	args := make([]any, 0, 3)
	args = append(args, couponID)
	if normEmail != "" {
		clauses = append(clauses, "LOWER(TRIM(customer_email)) = ?")
		args = append(args, normEmail)
	}
	if normPhone != "" {
		clauses = append(clauses, "customer_phone = ?")
		args = append(args, normPhone)
	}
	if len(clauses) == 0 {
		return 0
	}
	var count int
	_ = q.QueryRow(
		`SELECT COUNT(*) FROM coupon_redemptions WHERE coupon_id = ? AND (`+strings.Join(clauses, " OR ")+`)`,
		args...,
	).Scan(&count)
	return count
}

func hasPreviousCompletedOrPendingOrder(q Querier, normEmail, normPhone string) bool {
	rows, err := q.Query(`SELECT customer_email, customer_phone FROM orders WHERE status != 'cancelled'`)
	if err != nil {
		return false
	}
	defer rows.Close()
	for rows.Next() {
		var em, ph string
		if rows.Scan(&em, &ph) == nil {
			if normEmail != "" && NormalizeEmail(em) == normEmail {
				return true
			}
			if normPhone != "" && NormalizePhone(ph) == normPhone {
				return true
			}
		}
	}
	return false
}

// EvaluateCoupon validates every rule (schedule, first-N cap, per-user cap, first-order, min spend, scope) cleanly.
func EvaluateCoupon(
	q Querier,
	rawCode string,
	customerEmail string,
	customerPhone string,
	items []CartEvalItem,
	subtotalPaise int,
	shippingCostPaise int,
	nowUnix int64,
) EvalResult {
	code := NormalizeCode(rawCode)
	if code == "" {
		return EvalResult{Valid: false, Message: "Enter a promo code to apply."}
	}

	rc, err := scanCoupon(q.QueryRow(`SELECT `+SelectCouponColumns+` FROM coupons WHERE UPPER(code) = ? LIMIT 1`, code))
	if err != nil {
		return EvalResult{Valid: false, Message: fmt.Sprintf("Coupon code %s was not found.", code)}
	}
	c := rc.c

	if !c.Active {
		return EvalResult{Valid: false, Message: fmt.Sprintf("%s is currently paused.", c.Code)}
	}
	if rc.startsAt.Valid && nowUnix < rc.startsAt.Int64 {
		return EvalResult{Valid: false, Message: fmt.Sprintf("%s is not active yet.", c.Code)}
	}
	if rc.endsAt.Valid && nowUnix > rc.endsAt.Int64 {
		return EvalResult{Valid: false, Message: fmt.Sprintf("%s has expired.", c.Code)}
	}
	if c.MaxTotalUses != nil && c.UsedCount >= *c.MaxTotalUses {
		return EvalResult{
			Valid:   false,
			Message: fmt.Sprintf("%s has reached all %d available claims.", c.Code, *c.MaxTotalUses),
		}
	}

	normEmail := NormalizeEmail(customerEmail)
	normPhone := NormalizePhone(customerPhone)
	hasIdentity := normEmail != "" || len(normPhone) >= 7
	requiresIdentity := false

	if c.MaxUsesPerUser != nil {
		if !hasIdentity {
			requiresIdentity = true
		} else if usedByUser := countUserRedemptions(q, c.ID, normEmail, normPhone); usedByUser >= *c.MaxUsesPerUser {
			return EvalResult{
				Valid:   false,
				Message: fmt.Sprintf("You have already used %s (%d/%d limit per customer).", c.Code, usedByUser, *c.MaxUsesPerUser),
			}
		}
	}

	if c.FirstOrderOnly {
		if !hasIdentity {
			requiresIdentity = true
		} else if hasPreviousCompletedOrPendingOrder(q, normEmail, normPhone) {
			return EvalResult{
				Valid:   false,
				Message: fmt.Sprintf("%s is valid on a customer's first order only.", c.Code),
			}
		}
	}

	// Calculate eligible cart subtotal based on Cultural / Category / Product targeting
	catSet := make(map[string]struct{}, len(c.ApplicableCategoryIDs))
	for _, cid := range c.ApplicableCategoryIDs {
		if cid != "" {
			catSet[cid] = struct{}{}
		}
	}
	prodSet := make(map[string]struct{}, len(c.ApplicableProductIDs))
	for _, pid := range c.ApplicableProductIDs {
		if pid != "" {
			prodSet[pid] = struct{}{}
		}
	}

	hasProductScope := c.CulturalOnly || len(catSet) > 0 || len(prodSet) > 0
	eligibleSubtotal := subtotalPaise
	if hasProductScope && len(items) > 0 {
		eligibleSubtotal = 0
		for _, it := range items {
			if c.CulturalOnly && !it.IsCultural {
				continue
			}
			if len(catSet) > 0 {
				if _, ok := catSet[it.CategoryID]; !ok {
					continue
				}
			}
			if len(prodSet) > 0 {
				if _, ok := prodSet[it.ProductID]; !ok {
					continue
				}
			}
			eligibleSubtotal += it.LineTotalPaise
		}
		if eligibleSubtotal <= 0 {
			msg := fmt.Sprintf("None of the items in your build queue qualify for %s.", c.Code)
			if c.CulturalOnly && len(catSet) == 0 && len(prodSet) == 0 {
				msg = fmt.Sprintf("%s applies only to Cultural & Faith editions.", c.Code)
			}
			return EvalResult{Valid: false, Message: msg}
		}
	}

	if c.MinOrderPaise > 0 && subtotalPaise < c.MinOrderPaise {
		return EvalResult{
			Valid:   false,
			Message: fmt.Sprintf("Add %s more to reach the %s minimum for %s.", formatRupees(c.MinOrderPaise-subtotalPaise), formatRupees(c.MinOrderPaise), c.Code),
		}
	}

	itemDiscount := 0
	shipDiscount := 0
	switch c.DiscountType {
	case "percent":
		itemDiscount = int(math.Round(float64(eligibleSubtotal) * float64(c.DiscountValue) / 100.0))
		if c.MaxDiscountPaise != nil && *c.MaxDiscountPaise > 0 && itemDiscount > *c.MaxDiscountPaise {
			itemDiscount = *c.MaxDiscountPaise
		}
		if itemDiscount > eligibleSubtotal {
			itemDiscount = eligibleSubtotal
		}
	case "fixed":
		itemDiscount = c.DiscountValue
		if itemDiscount > eligibleSubtotal {
			itemDiscount = eligibleSubtotal
		}
	case "free_shipping":
		if shippingCostPaise > 0 {
			shipDiscount = shippingCostPaise
		}
	}
	if itemDiscount < 0 {
		itemDiscount = 0
	}
	if shipDiscount < 0 {
		shipDiscount = 0
	}
	totalSavings := itemDiscount + shipDiscount

	msg := fmt.Sprintf("%s applied — you save %s", c.Code, formatRupees(totalSavings))
	if c.DiscountType == "free_shipping" && shippingCostPaise == 0 {
		msg = fmt.Sprintf("%s applied — Free Shipping unlocked", c.Code)
	} else if requiresIdentity {
		msg += " (verified with your email/phone at checkout)"
	}

	return EvalResult{
		Valid:                 true,
		Message:               msg,
		Coupon:                &c,
		DiscountPaise:         itemDiscount,
		ShippingDiscountPaise: shipDiscount,
		TotalSavingsPaise:     totalSavings,
		RequiresIdentityCheck: requiresIdentity,
	}
}

// RedeemCouponTx validates and atomically increments used_count + records coupon_redemptions inside an order transaction.
func RedeemCouponTx(
	ctx context.Context,
	tx *sql.Tx,
	rawCode string,
	orderID string,
	orderNumber string,
	customerEmail string,
	customerPhone string,
	items []CartEvalItem,
	subtotalPaise int,
	shippingCostPaise int,
) (EvalResult, error) {
	now := time.Now().Unix()
	eval := EvaluateCoupon(tx, rawCode, customerEmail, customerPhone, items, subtotalPaise, shippingCostPaise, now)
	if !eval.Valid || eval.Coupon == nil {
		return eval, errors.New(eval.Message)
	}

	res, err := tx.Exec(`
		UPDATE coupons
		SET used_count = used_count + 1, updated_at = ?
		WHERE id = ? AND active = 1 AND (max_total_uses IS NULL OR used_count < max_total_uses)
	`, now, eval.Coupon.ID)
	if err != nil {
		return eval, err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return eval, fmt.Errorf("%s has reached its maximum redemption limit.", eval.Coupon.Code)
	}

	_, err = tx.Exec(`
		INSERT INTO coupon_redemptions (
			id, coupon_id, coupon_code, order_id, order_number,
			customer_email, customer_phone, discount_paise, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		uuid.NewString(), eval.Coupon.ID, eval.Coupon.Code, orderID, orderNumber,
		NormalizeEmail(customerEmail), NormalizePhone(customerPhone), eval.TotalSavingsPaise, now,
	)
	if err != nil {
		return eval, err
	}

	cache.InvalidatePrefix(ctx, "coupons:")
	return eval, nil
}

func InvalidatePromoCaches(ctx context.Context) {
	cache.InvalidatePrefix(ctx, "banners:")
	cache.InvalidatePrefix(ctx, "coupons:")
}
