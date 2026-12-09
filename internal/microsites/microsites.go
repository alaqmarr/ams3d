package microsites

import (
	"context"
	"crypto/rand"
	"crypto/tls"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/db"

	"github.com/google/uuid"
)

const hostCachePrefix = "microsite:host:"

var reservedSubdomains = map[string]bool{
	"www": true, "api": true, "admin": true, "mail": true, "ftp": true,
	"ns1": true, "ns2": true, "cdn": true, "static": true, "assets": true,
	"media": true, "shop": true, "store": true, "checkout": true,
}

var reSubdomainValid = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`)

type HighlightItem struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	Metric      string `json:"metric"`
}

type TestimonialItem struct {
	Author string `json:"author"`
	Role   string `json:"role"`
	Quote  string `json:"quote"`
	Rating int    `json:"rating"`
}

type FaqItem struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

type DomainStatusReport struct {
	Host                string   `json:"host"`
	RootDomain          string   `json:"rootDomain"`
	ServerIP            string   `json:"serverIp"`
	CheckedAt           string   `json:"checkedAt"`
	DnsResolved         bool     `json:"dnsResolved"`
	DnsIPs              []string `json:"dnsIps"`
	DnsCname            string   `json:"dnsCname"`
	DnsMatchesServer    bool     `json:"dnsMatchesServer"`
	WildcardDnsDetected bool     `json:"wildcardDnsDetected"`
	DnsLatencyMs        int64    `json:"dnsLatencyMs"`
	DnsError            string   `json:"dnsError"`
	SslValid            bool     `json:"sslValid"`
	SslWildcard         bool     `json:"sslWildcard"`
	SslIssuer           string   `json:"sslIssuer"`
	SslSubject          string   `json:"sslSubject"`
	SslExpiresAt        string   `json:"sslExpiresAt"`
	SslDaysRemaining    int      `json:"sslDaysRemaining"`
	SslError            string   `json:"sslError"`
	HttpStatus          int      `json:"httpStatus"`
	HttpLatencyMs       int64    `json:"httpLatencyMs"`
	RoutedToMicrosite   bool     `json:"routedToMicrosite"`
	HttpError           string   `json:"httpError"`
	OverallStatus       string   `json:"overallStatus"` // live | ssl_pending | misrouted | dns_missing | inactive
	Summary             string   `json:"summary"`
}

type Microsite struct {
	ID                  string              `json:"id"`
	ProductID           string              `json:"productId"`
	ProductName         string              `json:"productName,omitempty"`
	ProductSlug         string              `json:"productSlug,omitempty"`
	ProductSku          string              `json:"productSku,omitempty"`
	ProductPricePaise   int                 `json:"productPricePaise,omitempty"`
	ProductImageUrl     string              `json:"productImageUrl,omitempty"`
	Subdomain           string              `json:"subdomain"`
	CustomDomain        string              `json:"customDomain"`
	Title               string              `json:"title"`
	Eyebrow             string              `json:"eyebrow"`
	HeroHeadline        string              `json:"heroHeadline"`
	HeroSubheadline     string              `json:"heroSubheadline"`
	HeroImageUrl        string              `json:"heroImageUrl"`
	StoryHeading        string              `json:"storyHeading"`
	StoryBody           string              `json:"storyBody"`
	Highlights          []HighlightItem     `json:"highlights"`
	Testimonials        []TestimonialItem   `json:"testimonials"`
	Faqs                []FaqItem           `json:"faqs"`
	ThemeAccent         string              `json:"themeAccent"`
	ThemeBg             string              `json:"themeBg"`
	ThemeSurfaceDark    string              `json:"themeSurfaceDark"`
	PromoBannerText     string              `json:"promoBannerText"`
	PromoBadge          string              `json:"promoBadge"`
	PromoCouponCode     string              `json:"promoCouponCode"`
	PromoEndsAt         *string             `json:"promoEndsAt"`
	WhatsappPrefill     string              `json:"whatsappPrefill"`
	ShowMainStoreLink   bool                `json:"showMainStoreLink"`
	SeoTitle            string              `json:"seoTitle"`
	SeoDescription      string              `json:"seoDescription"`
	LastDomainCheck     *DomainStatusReport `json:"lastDomainCheck"`
	LastDomainCheckedAt *string             `json:"lastDomainCheckedAt"`
	Active              bool                `json:"active"`
	CreatedAt           string              `json:"createdAt"`
	UpdatedAt           string              `json:"updatedAt"`
}

type UpsertInput struct {
	ProductID         string            `json:"productId"`
	Subdomain         string            `json:"subdomain"`
	CustomDomain      string            `json:"customDomain"`
	Title             string            `json:"title"`
	Eyebrow           string            `json:"eyebrow"`
	HeroHeadline      string            `json:"heroHeadline"`
	HeroSubheadline   string            `json:"heroSubheadline"`
	HeroImageUrl      string            `json:"heroImageUrl"`
	StoryHeading      string            `json:"storyHeading"`
	StoryBody         string            `json:"storyBody"`
	Highlights        []HighlightItem   `json:"highlights"`
	Testimonials      []TestimonialItem `json:"testimonials"`
	Faqs              []FaqItem         `json:"faqs"`
	ThemeAccent       string            `json:"themeAccent"`
	ThemeBg           string            `json:"themeBg"`
	ThemeSurfaceDark  string            `json:"themeSurfaceDark"`
	PromoBannerText   string            `json:"promoBannerText"`
	PromoBadge        string            `json:"promoBadge"`
	PromoCouponCode   string            `json:"promoCouponCode"`
	PromoEndsAt       *string           `json:"promoEndsAt"`
	WhatsappPrefill   string            `json:"whatsappPrefill"`
	ShowMainStoreLink *bool             `json:"showMainStoreLink"`
	SeoTitle          string            `json:"seoTitle"`
	SeoDescription    string            `json:"seoDescription"`
	Active            *bool             `json:"active"`
}

func NormalizeSubdomain(raw string) (string, error) {
	s := strings.ToLower(strings.TrimSpace(raw))
	s = strings.TrimPrefix(s, "https://")
	s = strings.TrimPrefix(s, "http://")
	if idx := strings.Index(s, "."); idx > 0 {
		s = s[:idx]
	}
	s = strings.Trim(s, "- ")
	if s == "" || !reSubdomainValid.MatchString(s) {
		return "", errors.New("Subdomain must contain lowercase letters, numbers, and hyphens only (1-63 chars).")
	}
	if reservedSubdomains[s] {
		return "", fmt.Errorf("Subdomain %q is reserved and cannot be used.", s)
	}
	return s, nil
}

func NormalizeCustomDomain(raw string) string {
	d := strings.ToLower(strings.TrimSpace(raw))
	d = strings.TrimPrefix(d, "https://")
	d = strings.TrimPrefix(d, "http://")
	if idx := strings.IndexAny(d, "/?#"); idx >= 0 {
		d = d[:idx]
	}
	if host, _, err := net.SplitHostPort(d); err == nil {
		d = host
	}
	return strings.TrimSuffix(d, ".")
}

func RootDomain(siteURL string) string {
	u := strings.TrimSpace(siteURL)
	if u == "" {
		return "ams4printing.com"
	}
	if !strings.Contains(u, "://") {
		u = "https://" + u
	}
	parsed, err := url.Parse(u)
	if err != nil || parsed.Host == "" {
		return "ams4printing.com"
	}
	host := parsed.Hostname()
	host = strings.TrimPrefix(strings.ToLower(host), "www.")
	if host == "" || host == "127.0.0.1" || host == "localhost" {
		return "ams4printing.com"
	}
	return host
}

func PrimaryHost(ms *Microsite, rootDomain string) string {
	if ms == nil {
		return ""
	}
	if strings.TrimSpace(ms.CustomDomain) != "" {
		return strings.TrimSpace(ms.CustomDomain)
	}
	rd := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(rootDomain)), "www.")
	if rd == "" {
		rd = "ams4printing.com"
	}
	return ms.Subdomain + "." + rd
}

func StripHostPort(rawHost string) string {
	h := strings.ToLower(strings.TrimSpace(rawHost))
	if comma := strings.Index(h, ","); comma > 0 {
		h = strings.TrimSpace(h[:comma])
	}
	if host, _, err := net.SplitHostPort(h); err == nil {
		return strings.TrimSuffix(host, ".")
	}
	if strings.Contains(h, ":") {
		// Handle bare host:port
		parts := strings.SplitN(h, ":", 2)
		return strings.TrimSuffix(parts[0], ".")
	}
	return strings.TrimSuffix(h, ".")
}

func ExtractSubdomainForRoot(host, rootDomain string) string {
	h := StripHostPort(host)
	rd := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(rootDomain)), "www.")
	if h == "" || rd == "" {
		return ""
	}
	suffix := "." + rd
	if strings.HasSuffix(h, suffix) {
		sub := strings.TrimSuffix(h, suffix)
		if sub != "" && sub != "www" && !strings.Contains(sub, ".") {
			return sub
		}
	}
	if strings.HasSuffix(h, ".localhost") {
		sub := strings.TrimSuffix(h, ".localhost")
		if sub != "" && sub != "www" && !strings.Contains(sub, ".") {
			return sub
		}
	}
	return ""
}

func InvalidateCaches(ctx context.Context) {
	cache.InvalidatePrefix(ctx, hostCachePrefix)
}

func unixPtrToISO(v sql.NullInt64) *string {
	if !v.Valid || v.Int64 <= 0 {
		return nil
	}
	s := time.Unix(v.Int64, 0).UTC().Format(time.RFC3339)
	return &s
}

func parseOptionalUnix(s *string) *int64 {
	if s == nil {
		return nil
	}
	t := strings.TrimSpace(*s)
	if t == "" {
		return nil
	}
	layouts := []string{time.RFC3339, time.RFC3339Nano, "2006-01-02T15:04", "2006-01-02 15:04:05"}
	for _, layout := range layouts {
		if parsed, err := time.Parse(layout, t); err == nil {
			v := parsed.Unix()
			return &v
		}
	}
	return nil
}

func scanMicrositeRow(rows interface {
	Scan(dest ...any) error
}) (*Microsite, error) {
	var (
		ms                                    Microsite
		highlightsJSON, testimonialsJSON      string
		faqsJSON, lastCheckJSON               string
		promoEnds, lastChecked                sql.NullInt64
		showMainInt, activeInt                int
		createdUnix, updatedUnix              int64
		prodName, prodSlug, prodSku, prodImg sql.NullString
		prodPrice                             sql.NullInt64
	)

	err := rows.Scan(
		&ms.ID, &ms.ProductID, &ms.Subdomain, &ms.CustomDomain,
		&ms.Title, &ms.Eyebrow, &ms.HeroHeadline, &ms.HeroSubheadline, &ms.HeroImageUrl,
		&ms.StoryHeading, &ms.StoryBody, &highlightsJSON, &testimonialsJSON, &faqsJSON,
		&ms.ThemeAccent, &ms.ThemeBg, &ms.ThemeSurfaceDark,
		&ms.PromoBannerText, &ms.PromoBadge, &ms.PromoCouponCode, &promoEnds,
		&ms.WhatsappPrefill, &showMainInt, &ms.SeoTitle, &ms.SeoDescription,
		&lastCheckJSON, &lastChecked, &activeInt, &createdUnix, &updatedUnix,
		&prodName, &prodSlug, &prodSku, &prodPrice, &prodImg,
	)
	if err != nil {
		return nil, err
	}

	ms.ShowMainStoreLink = showMainInt != 0
	ms.Active = activeInt != 0
	ms.PromoEndsAt = unixPtrToISO(promoEnds)
	ms.LastDomainCheckedAt = unixPtrToISO(lastChecked)
	ms.CreatedAt = time.Unix(createdUnix, 0).UTC().Format(time.RFC3339)
	ms.UpdatedAt = time.Unix(updatedUnix, 0).UTC().Format(time.RFC3339)

	ms.ProductName = prodName.String
	ms.ProductSlug = prodSlug.String
	ms.ProductSku = prodSku.String
	ms.ProductPricePaise = int(prodPrice.Int64)
	ms.ProductImageUrl = prodImg.String

	ms.Highlights = []HighlightItem{}
	_ = json.Unmarshal([]byte(highlightsJSON), &ms.Highlights)
	if ms.Highlights == nil {
		ms.Highlights = []HighlightItem{}
	}
	ms.Testimonials = []TestimonialItem{}
	_ = json.Unmarshal([]byte(testimonialsJSON), &ms.Testimonials)
	if ms.Testimonials == nil {
		ms.Testimonials = []TestimonialItem{}
	}
	ms.Faqs = []FaqItem{}
	_ = json.Unmarshal([]byte(faqsJSON), &ms.Faqs)
	if ms.Faqs == nil {
		ms.Faqs = []FaqItem{}
	}

	if strings.TrimSpace(lastCheckJSON) != "" {
		var rep DomainStatusReport
		if json.Unmarshal([]byte(lastCheckJSON), &rep) == nil && rep.Host != "" {
			ms.LastDomainCheck = &rep
		}
	}

	return &ms, nil
}

const selectMicrositeCols = `
	SELECT m.id, m.product_id, m.subdomain, m.custom_domain,
		m.title, m.eyebrow, m.hero_headline, m.hero_subheadline, m.hero_image_url,
		m.story_heading, m.story_body, m.highlights_json, m.testimonials_json, m.faqs_json,
		m.theme_accent, m.theme_bg, m.theme_surface_dark,
		m.promo_banner_text, m.promo_badge, m.promo_coupon_code, m.promo_ends_at,
		m.whatsapp_prefill, m.show_main_store_link, m.seo_title, m.seo_description,
		m.last_domain_check_json, m.last_domain_checked_at, m.active, m.created_at, m.updated_at,
		p.name, p.slug, p.sku, p.base_price_paise,
		(SELECT url FROM product_images WHERE product_id = m.product_id ORDER BY sort_order ASC LIMIT 1)
	FROM product_microsites m
	LEFT JOIN products p ON p.id = m.product_id
`

func List(ctx context.Context) ([]Microsite, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	rows, err := conn.Query(selectMicrositeCols + ` ORDER BY m.created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]Microsite, 0)
	for rows.Next() {
		ms, err := scanMicrositeRow(rows)
		if err == nil && ms != nil {
			out = append(out, *ms)
		}
	}
	return out, nil
}

func GetByID(ctx context.Context, id string) (*Microsite, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	row := conn.QueryRow(selectMicrositeCols+` WHERE m.id = ? LIMIT 1`, id)
	ms, err := scanMicrositeRow(row)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return ms, nil
}

func GetBySubdomain(ctx context.Context, sub string) (*Microsite, error) {
	clean := strings.ToLower(strings.TrimSpace(sub))
	if clean == "" {
		return nil, nil
	}
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	row := conn.QueryRow(selectMicrositeCols+` WHERE m.subdomain = ? LIMIT 1`, clean)
	ms, err := scanMicrositeRow(row)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return ms, nil
}

// LookupByHost resolves an active microsite for either <subdomain>.<rootDomain>, <subdomain>.localhost, or a customDomain.
func LookupByHost(ctx context.Context, rawHost, rootDomain string) (*Microsite, error) {
	host := StripHostPort(rawHost)
	if host == "" || host == "localhost" || host == "127.0.0.1" {
		return nil, nil
	}
	rd := RootDomain(rootDomain)
	if host == rd || host == "www."+rd {
		return nil, nil
	}

	cacheKey := hostCachePrefix + host
	if cached, ok := cache.Get[Microsite](ctx, cacheKey); ok {
		if cached.ID == "" {
			return nil, nil
		}
		return &cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}

	sub := ExtractSubdomainForRoot(host, rd)
	var row *sql.Row
	if sub != "" {
		row = conn.QueryRow(selectMicrositeCols+` WHERE m.active = 1 AND (m.subdomain = ? OR LOWER(m.custom_domain) = ?) LIMIT 1`, sub, host)
	} else {
		row = conn.QueryRow(selectMicrositeCols+` WHERE m.active = 1 AND LOWER(m.custom_domain) = ? LIMIT 1`, host)
	}

	ms, err := scanMicrositeRow(row)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			// Short negative cache so unknown hosts don't hammer SQLite.
			cache.Set(ctx, cacheKey, Microsite{}, 15*time.Second)
			return nil, nil
		}
		return nil, err
	}

	cache.Set(ctx, cacheKey, *ms, 60*time.Second)
	return ms, nil
}

func Create(ctx context.Context, in UpsertInput) (*Microsite, error) {
	sub, err := NormalizeSubdomain(in.Subdomain)
	if err != nil {
		return nil, err
	}
	productID := strings.TrimSpace(in.ProductID)
	if productID == "" {
		return nil, errors.New("Select a product for this hero page.")
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}

	var exists int
	if err := conn.QueryRow(`SELECT COUNT(*) FROM products WHERE id = ?`, productID).Scan(&exists); err != nil || exists == 0 {
		return nil, errors.New("Selected product was not found.")
	}
	if err := conn.QueryRow(`SELECT COUNT(*) FROM product_microsites WHERE subdomain = ?`, sub).Scan(&exists); err == nil && exists > 0 {
		return nil, fmt.Errorf("Subdomain %q is already assigned to another product.", sub)
	}

	customDomain := NormalizeCustomDomain(in.CustomDomain)
	if customDomain != "" {
		if err := conn.QueryRow(`SELECT COUNT(*) FROM product_microsites WHERE LOWER(custom_domain) = ?`, customDomain).Scan(&exists); err == nil && exists > 0 {
			return nil, fmt.Errorf("Custom domain %q is already in use.", customDomain)
		}
	}

	id := "ms-" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	now := time.Now().Unix()

	showMain := true
	if in.ShowMainStoreLink != nil {
		showMain = *in.ShowMainStoreLink
	}
	active := true
	if in.Active != nil {
		active = *in.Active
	}
	accent := strings.TrimSpace(in.ThemeAccent)
	if accent == "" {
		accent = "#EA5B0C"
	}
	bg := strings.TrimSpace(in.ThemeBg)
	if bg == "" {
		bg = "#F6F4EF"
	}
	dark := strings.TrimSpace(in.ThemeSurfaceDark)
	if dark == "" {
		dark = "#141413"
	}

	hlJSON, _ := json.Marshal(defaultSlice(in.Highlights))
	tmJSON, _ := json.Marshal(defaultSlice(in.Testimonials))
	fqJSON, _ := json.Marshal(defaultSlice(in.Faqs))
	promoEnds := parseOptionalUnix(in.PromoEndsAt)

	_, err = conn.Exec(`
		INSERT INTO product_microsites (
			id, product_id, subdomain, custom_domain, title, eyebrow,
			hero_headline, hero_subheadline, hero_image_url, story_heading, story_body,
			highlights_json, testimonials_json, faqs_json,
			theme_accent, theme_bg, theme_surface_dark,
			promo_banner_text, promo_badge, promo_coupon_code, promo_ends_at,
			whatsapp_prefill, show_main_store_link, seo_title, seo_description,
			active, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		id, productID, sub, customDomain, strings.TrimSpace(in.Title), strings.TrimSpace(in.Eyebrow),
		strings.TrimSpace(in.HeroHeadline), strings.TrimSpace(in.HeroSubheadline), strings.TrimSpace(in.HeroImageUrl),
		strings.TrimSpace(in.StoryHeading), strings.TrimSpace(in.StoryBody),
		string(hlJSON), string(tmJSON), string(fqJSON),
		accent, bg, dark,
		strings.TrimSpace(in.PromoBannerText), strings.TrimSpace(in.PromoBadge), strings.ToUpper(strings.TrimSpace(in.PromoCouponCode)), promoEnds,
		strings.TrimSpace(in.WhatsappPrefill), db.BoolToInt(showMain), strings.TrimSpace(in.SeoTitle), strings.TrimSpace(in.SeoDescription),
		db.BoolToInt(active), now, now,
	)
	if err != nil {
		return nil, err
	}

	InvalidateCaches(ctx)
	return GetByID(ctx, id)
}

func Update(ctx context.Context, id string, in UpsertInput) (*Microsite, error) {
	existing, err := GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if existing == nil {
		return nil, errors.New("Hero page not found.")
	}

	sub := existing.Subdomain
	if strings.TrimSpace(in.Subdomain) != "" {
		sub, err = NormalizeSubdomain(in.Subdomain)
		if err != nil {
			return nil, err
		}
	}

	productID := existing.ProductID
	if strings.TrimSpace(in.ProductID) != "" {
		productID = strings.TrimSpace(in.ProductID)
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}

	var cnt int
	if err := conn.QueryRow(`SELECT COUNT(*) FROM product_microsites WHERE subdomain = ? AND id != ?`, sub, id).Scan(&cnt); err == nil && cnt > 0 {
		return nil, fmt.Errorf("Subdomain %q is already assigned to another product.", sub)
	}
	customDomain := NormalizeCustomDomain(in.CustomDomain)
	if customDomain != "" {
		if err := conn.QueryRow(`SELECT COUNT(*) FROM product_microsites WHERE LOWER(custom_domain) = ? AND id != ?`, customDomain, id).Scan(&cnt); err == nil && cnt > 0 {
			return nil, fmt.Errorf("Custom domain %q is already in use.", customDomain)
		}
	}

	showMain := existing.ShowMainStoreLink
	if in.ShowMainStoreLink != nil {
		showMain = *in.ShowMainStoreLink
	}
	active := existing.Active
	if in.Active != nil {
		active = *in.Active
	}

	accent := strings.TrimSpace(in.ThemeAccent)
	if accent == "" {
		accent = existing.ThemeAccent
	}
	bg := strings.TrimSpace(in.ThemeBg)
	if bg == "" {
		bg = existing.ThemeBg
	}
	dark := strings.TrimSpace(in.ThemeSurfaceDark)
	if dark == "" {
		dark = existing.ThemeSurfaceDark
	}

	hlJSON, _ := json.Marshal(defaultSlice(in.Highlights))
	tmJSON, _ := json.Marshal(defaultSlice(in.Testimonials))
	fqJSON, _ := json.Marshal(defaultSlice(in.Faqs))
	promoEnds := parseOptionalUnix(in.PromoEndsAt)
	now := time.Now().Unix()

	_, err = conn.Exec(`
		UPDATE product_microsites SET
			product_id = ?, subdomain = ?, custom_domain = ?, title = ?, eyebrow = ?,
			hero_headline = ?, hero_subheadline = ?, hero_image_url = ?, story_heading = ?, story_body = ?,
			highlights_json = ?, testimonials_json = ?, faqs_json = ?,
			theme_accent = ?, theme_bg = ?, theme_surface_dark = ?,
			promo_banner_text = ?, promo_badge = ?, promo_coupon_code = ?, promo_ends_at = ?,
			whatsapp_prefill = ?, show_main_store_link = ?, seo_title = ?, seo_description = ?,
			active = ?, updated_at = ?
		WHERE id = ?
	`,
		productID, sub, customDomain, strings.TrimSpace(in.Title), strings.TrimSpace(in.Eyebrow),
		strings.TrimSpace(in.HeroHeadline), strings.TrimSpace(in.HeroSubheadline), strings.TrimSpace(in.HeroImageUrl),
		strings.TrimSpace(in.StoryHeading), strings.TrimSpace(in.StoryBody),
		string(hlJSON), string(tmJSON), string(fqJSON),
		accent, bg, dark,
		strings.TrimSpace(in.PromoBannerText), strings.TrimSpace(in.PromoBadge), strings.ToUpper(strings.TrimSpace(in.PromoCouponCode)), promoEnds,
		strings.TrimSpace(in.WhatsappPrefill), db.BoolToInt(showMain), strings.TrimSpace(in.SeoTitle), strings.TrimSpace(in.SeoDescription),
		db.BoolToInt(active), now, id,
	)
	if err != nil {
		return nil, err
	}

	InvalidateCaches(ctx)
	return GetByID(ctx, id)
}

func Delete(ctx context.Context, id string) error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	_, err = conn.Exec(`DELETE FROM product_microsites WHERE id = ?`, id)
	if err == nil {
		InvalidateCaches(ctx)
	}
	return err
}

func defaultSlice[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

var (
	publicIPMu      sync.Mutex
	cachedPublicIP  string
	cachedPublicAt  time.Time
)

func DetectServerPublicIP(ctx context.Context) string {
	if envIP := strings.TrimSpace(os.Getenv("SERVER_PUBLIC_IP")); envIP != "" {
		return envIP
	}
	publicIPMu.Lock()
	if cachedPublicIP != "" && time.Since(cachedPublicAt) < 15*time.Minute {
		ip := cachedPublicIP
		publicIPMu.Unlock()
		return ip
	}
	publicIPMu.Unlock()

	cctx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()
	req, err := http.NewRequestWithContext(cctx, http.MethodGet, "https://api.ipify.org", nil)
	if err != nil {
		return ""
	}
	resp, err := (&http.Client{Timeout: 2500 * time.Millisecond}).Do(req)
	if err != nil {
		return ""
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 64))
	if err != nil {
		return ""
	}
	ip := strings.TrimSpace(string(body))
	if net.ParseIP(ip) == nil {
		return ""
	}

	publicIPMu.Lock()
	cachedPublicIP = ip
	cachedPublicAt = time.Now()
	publicIPMu.Unlock()
	return ip
}

// CheckDomainStatus runs live DNS, TLS certificate, and HTTPS routing probes for a hero microsite.
func CheckDomainStatus(ctx context.Context, ms *Microsite, rootDomain string) (*DomainStatusReport, error) {
	rd := RootDomain(rootDomain)
	host := PrimaryHost(ms, rd)
	serverIP := DetectServerPublicIP(ctx)

	rep := &DomainStatusReport{
		Host:       host,
		RootDomain: rd,
		ServerIP:   serverIP,
		CheckedAt:  time.Now().UTC().Format(time.RFC3339),
		DnsIPs:     []string{},
	}

	if host == "" {
		rep.OverallStatus = "dns_missing"
		rep.Summary = "No subdomain or domain configured."
		return rep, nil
	}

	var wg sync.WaitGroup

	// 1. DNS check + wildcard canary
	wg.Add(1)
	go func() {
		defer wg.Done()
		start := time.Now()
		dctx, cancel := context.WithTimeout(ctx, 4*time.Second)
		defer cancel()

		ips, err := net.DefaultResolver.LookupHost(dctx, host)
		rep.DnsLatencyMs = time.Since(start).Milliseconds()
		if err != nil || len(ips) == 0 {
			if err != nil {
				rep.DnsError = err.Error()
			} else {
				rep.DnsError = "No A or AAAA records returned"
			}
			return
		}
		rep.DnsResolved = true
		rep.DnsIPs = ips

		if cname, cerr := net.DefaultResolver.LookupCNAME(dctx, host); cerr == nil {
			clean := strings.TrimSuffix(cname, ".")
			if clean != "" && !strings.EqualFold(clean, host) {
				rep.DnsCname = clean
			}
		}

		if serverIP != "" {
			for _, ip := range ips {
				if ip == serverIP {
					rep.DnsMatchesServer = true
					break
				}
			}
		} else {
			rep.DnsMatchesServer = true
		}

		// Wildcard DNS canary check on random label
		var rnd [3]byte
		_, _ = rand.Read(rnd[:])
		canary := "wc-" + hex.EncodeToString(rnd[:]) + "." + rd
		if wips, werr := net.DefaultResolver.LookupHost(dctx, canary); werr == nil && len(wips) > 0 {
			rep.WildcardDnsDetected = true
		}
	}()

	// 2. TLS certificate check
	wg.Add(1)
	go func() {
		defer wg.Done()
		dialer := &net.Dialer{Timeout: 4 * time.Second}
		conn, err := tls.DialWithDialer(dialer, "tcp", net.JoinHostPort(host, "443"), &tls.Config{
			ServerName: host,
			MinVersion: tls.VersionTLS12,
		})
		if err != nil {
			rep.SslError = err.Error()
			// Retry unverified to inspect cert subject / expiry reason
			insecConn, ierr := tls.DialWithDialer(dialer, "tcp", net.JoinHostPort(host, "443"), &tls.Config{
				ServerName:         host,
				InsecureSkipVerify: true,
			})
			if ierr == nil {
				state := insecConn.ConnectionState()
				if len(state.PeerCertificates) > 0 {
					cert := state.PeerCertificates[0]
					rep.SslIssuer = cert.Issuer.CommonName
					rep.SslSubject = cert.Subject.CommonName
					rep.SslExpiresAt = cert.NotAfter.UTC().Format(time.RFC3339)
					rep.SslDaysRemaining = int(time.Until(cert.NotAfter).Hours() / 24)
				}
				_ = insecConn.Close()
			}
			return
		}
		defer conn.Close()

		rep.SslValid = true
		state := conn.ConnectionState()
		if len(state.PeerCertificates) > 0 {
			cert := state.PeerCertificates[0]
			rep.SslIssuer = cert.Issuer.CommonName
			if rep.SslIssuer == "" && len(cert.Issuer.Organization) > 0 {
				rep.SslIssuer = cert.Issuer.Organization[0]
			}
			rep.SslSubject = cert.Subject.CommonName
			rep.SslExpiresAt = cert.NotAfter.UTC().Format(time.RFC3339)
			rep.SslDaysRemaining = int(time.Until(cert.NotAfter).Hours() / 24)

			wcPattern := "*." + rd
			if strings.EqualFold(cert.Subject.CommonName, wcPattern) {
				rep.SslWildcard = true
			}
			for _, san := range cert.DNSNames {
				if strings.EqualFold(san, wcPattern) {
					rep.SslWildcard = true
					break
				}
			}
		}
	}()

	// 3. Live HTTPS reachability & proxy microsite verification
	wg.Add(1)
	go func() {
		defer wg.Done()
		start := time.Now()
		hctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()

		req, err := http.NewRequestWithContext(hctx, http.MethodGet, "https://"+host+"/", nil)
		if err != nil {
			rep.HttpError = err.Error()
			return
		}
		req.Header.Set("X-AMS3D-Healthcheck", "1")
		req.Header.Set("User-Agent", "AMS3D-DomainMonitor/1.0")

		cli := &http.Client{
			Timeout: 5 * time.Second,
			CheckRedirect: func(req *http.Request, via []*http.Request) error {
				if len(via) >= 3 {
					return http.ErrUseLastResponse
				}
				return nil
			},
		}
		resp, err := cli.Do(req)
		rep.HttpLatencyMs = time.Since(start).Milliseconds()
		if err != nil {
			rep.HttpError = err.Error()
			return
		}
		defer resp.Body.Close()
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

		rep.HttpStatus = resp.StatusCode
		headerSub := strings.TrimSpace(resp.Header.Get("X-AMS3D-Microsite"))
		if strings.EqualFold(headerSub, ms.Subdomain) {
			rep.RoutedToMicrosite = true
		}
	}()

	wg.Wait()

	switch {
	case !ms.Active:
		rep.OverallStatus = "inactive"
		rep.Summary = "Paused in admin settings. Visitors see the main site until resumed."
	case !rep.DnsResolved:
		rep.OverallStatus = "dns_missing"
		if serverIP != "" {
			rep.Summary = fmt.Sprintf("Add an A record (*.%s -> %s) in your DNS panel.", rd, serverIP)
		} else {
			rep.Summary = fmt.Sprintf("No DNS record found for %s yet.", host)
		}
	case !rep.SslValid:
		rep.OverallStatus = "ssl_pending"
		rep.Summary = fmt.Sprintf("DNS resolves, but SSL for %s is missing or invalid. Run Auto-SSL setup.", host)
	case rep.HttpStatus == 200 && rep.RoutedToMicrosite:
		rep.OverallStatus = "live"
		if rep.SslWildcard {
			rep.Summary = fmt.Sprintf("Live with wildcard SSL (%d days left) and %d ms response.", rep.SslDaysRemaining, rep.HttpLatencyMs)
		} else {
			rep.Summary = fmt.Sprintf("Live with HTTPS (%d days left) and %d ms response.", rep.SslDaysRemaining, rep.HttpLatencyMs)
		}
	default:
		rep.OverallStatus = "misrouted"
		if rep.HttpStatus == 200 && !rep.RoutedToMicrosite {
			rep.Summary = "HTTPS answered, but traffic did not hit this hero page. Reload wildcard Nginx config."
		} else if rep.HttpStatus > 0 {
			rep.Summary = fmt.Sprintf("HTTPS returned status %d. Check Nginx vhost and PM2 health.", rep.HttpStatus)
		} else {
			rep.Summary = "SSL handshake passed, but HTTPS request failed."
		}
	}

	// Persist latest snapshot in SQLite
	if conn, derr := db.GetDB(); derr == nil {
		if raw, merr := json.Marshal(rep); merr == nil {
			_, _ = conn.Exec(
				`UPDATE product_microsites SET last_domain_check_json = ?, last_domain_checked_at = ? WHERE id = ?`,
				string(raw), time.Now().Unix(), ms.ID,
			)
		}
	}

	return rep, nil
}
