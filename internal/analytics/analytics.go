package analytics

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/csv"
	"encoding/hex"
	"fmt"
	"net/url"
	"strings"
	"sync"
	"time"

	"ams3d/internal/db"

	"github.com/google/uuid"
)

var allowedEvents = map[string]bool{
	"page_view":       true,
	"page_exit":       true,
	"product_view":    true,
	"add_to_cart":     true,
	"checkout_start":  true,
	"coupon_apply":    true,
	"whatsapp_click":  true,
	"custom_inquiry":  true,
	"purchase":        true,
}

type EventInput struct {
	EventType      string `json:"eventType"`
	Host           string `json:"host"`
	MicrositeID    string `json:"micrositeId"`
	Path           string `json:"path"`
	ProductID      string `json:"productId"`
	OrderID        string `json:"orderId"`
	RevenuePaise   int    `json:"revenuePaise"`
	SessionID      string `json:"sessionId"`
	Referrer       string `json:"referrer"`
	UtmSource      string `json:"utmSource"`
	UtmMedium      string `json:"utmMedium"`
	UtmCampaign    string `json:"utmCampaign"`
	DurationMs     int    `json:"durationMs"`
	ClientIP       string `json:"-"`
	UserAgent      string `json:"-"`
	IsHealthcheck  bool   `json:"-"`
}

type DashboardFilter struct {
	Range       string // 24h | 7d | 30d | 90d | all
	MicrositeID string // "" (all) | "main" | specific ms-xxx
}

type MetricDelta struct {
	Current  int64   `json:"current"`
	Previous int64   `json:"previous"`
	DeltaPct float64 `json:"deltaPct"`
}

type KPIBundle struct {
	PageViews       MetricDelta `json:"pageViews"`
	UniqueVisitors  MetricDelta `json:"uniqueVisitors"`
	ProductViews    MetricDelta `json:"productViews"`
	AddToCarts      MetricDelta `json:"addToCarts"`
	WhatsappClicks  MetricDelta `json:"whatsappClicks"`
	Orders          MetricDelta `json:"orders"`
	RevenuePaise    MetricDelta `json:"revenuePaise"`
	ConversionRate  float64     `json:"conversionRate"`
	AvgOrderPaise   int64       `json:"avgOrderPaise"`
	AvgEngagementMs int64       `json:"avgEngagementMs"`
}

type SeriesPoint struct {
	Bucket       string `json:"bucket"`
	Label        string `json:"label"`
	PageViews    int64  `json:"pageViews"`
	Visitors     int64  `json:"visitors"`
	Orders       int64  `json:"orders"`
	RevenuePaise int64  `json:"revenuePaise"`
	Whatsapp     int64  `json:"whatsappClicks"`
}

type FunnelStep struct {
	Key        string  `json:"key"`
	Label      string  `json:"label"`
	Count      int64   `json:"count"`
	PctOfTop   float64 `json:"pctOfTop"`
}

type DomainRow struct {
	Key             string  `json:"key"`
	Label           string  `json:"label"`
	Subdomain       string  `json:"subdomain"`
	Host            string  `json:"host"`
	PageViews       int64   `json:"pageViews"`
	Visitors        int64   `json:"visitors"`
	WhatsappClicks  int64   `json:"whatsappClicks"`
	Orders          int64   `json:"orders"`
	RevenuePaise    int64   `json:"revenuePaise"`
	ConversionRate  float64 `json:"conversionRate"`
}

type PageRow struct {
	Path      string `json:"path"`
	PageViews int64  `json:"pageViews"`
	Visitors  int64  `json:"visitors"`
}

type ProductRow struct {
	ProductID    string  `json:"productId"`
	Name         string  `json:"name"`
	Slug         string  `json:"slug"`
	Views        int64   `json:"views"`
	AddToCarts   int64   `json:"addToCarts"`
	Whatsapp     int64   `json:"whatsapp"`
	Orders       int64   `json:"orders"`
	RevenuePaise int64   `json:"revenuePaise"`
	ConvPct      float64 `json:"convPct"`
}

type SourceRow struct {
	Source   string `json:"source"`
	Medium   string `json:"medium"`
	Campaign string `json:"campaign"`
	Visits   int64  `json:"visits"`
	Visitors int64  `json:"visitors"`
	Orders   int64  `json:"orders"`
	Revenue  int64  `json:"revenuePaise"`
}

type BreakdownItem struct {
	Label string `json:"label"`
	Count int64  `json:"count"`
}

type RecentEvent struct {
	EventType  string `json:"eventType"`
	Host       string `json:"host"`
	Path       string `json:"path"`
	DeviceType string `json:"deviceType"`
	Browser    string `json:"browser"`
	CreatedAt  string `json:"createdAt"`
}

type DashboardResponse struct {
	Range          string          `json:"range"`
	MicrositeID    string          `json:"micrositeId"`
	ActiveVisitors int64           `json:"activeVisitors"`
	KPIs           KPIBundle       `json:"kpis"`
	Series         []SeriesPoint   `json:"series"`
	Funnel         []FunnelStep    `json:"funnel"`
	Domains        []DomainRow     `json:"domains"`
	TopPages       []PageRow       `json:"topPages"`
	TopProducts    []ProductRow    `json:"topProducts"`
	Sources        []SourceRow     `json:"sources"`
	Devices        []BreakdownItem `json:"devices"`
	Browsers       []BreakdownItem `json:"browsers"`
	RecentEvents   []RecentEvent   `json:"recentEvents"`
}

// ParseUserAgent identifies bots and returns simple device, browser, and OS labels.
func ParseUserAgent(ua string) (isBot bool, deviceType, browser, osName string) {
	lower := strings.ToLower(ua)
	if lower == "" {
		return false, "desktop", "Direct", "Unknown"
	}
	botTokens := []string{
		"bot", "crawler", "spider", "slurp", "lighthouse", "headless",
		"pingdom", "uptimerobot", "curl/", "wget/", "python-requests",
		"go-http-client", "domainmonitor", "facebookexternalhit", "whatsapp",
	}
	for _, tok := range botTokens {
		if strings.Contains(lower, tok) {
			// Allow in-app WhatsApp iOS/Android browsers only if explicitly Mozilla + Mobile + NOT preview crawler
			if tok == "whatsapp" && strings.Contains(lower, "mozilla/") && strings.Contains(lower, "mobile") {
				continue
			}
			return true, "bot", "Bot", "Bot"
		}
	}

	switch {
	case strings.Contains(lower, "ipad") || strings.Contains(lower, "tablet"):
		deviceType = "tablet"
	case strings.Contains(lower, "mobi") || strings.Contains(lower, "iphone") || strings.Contains(lower, "android"):
		deviceType = "mobile"
	default:
		deviceType = "desktop"
	}

	switch {
	case strings.Contains(lower, "edg"):
		browser = "Edge"
	case strings.Contains(lower, "opr/") || strings.Contains(lower, "opera"):
		browser = "Opera"
	case strings.Contains(lower, "chrome") && !strings.Contains(lower, "chromium"):
		browser = "Chrome"
	case strings.Contains(lower, "safari") && !strings.Contains(lower, "chrome"):
		browser = "Safari"
	case strings.Contains(lower, "firefox"):
		browser = "Firefox"
	default:
		browser = "Other"
	}

	switch {
	case strings.Contains(lower, "iphone") || strings.Contains(lower, "ipad"):
		osName = "iOS"
	case strings.Contains(lower, "android"):
		osName = "Android"
	case strings.Contains(lower, "windows"):
		osName = "Windows"
	case strings.Contains(lower, "mac os x") || strings.Contains(lower, "macintosh"):
		osName = "macOS"
	case strings.Contains(lower, "linux"):
		osName = "Linux"
	default:
		osName = "Other"
	}

	return false, deviceType, browser, osName
}

func VisitorHash(ip, ua string, now time.Time) string {
	daySalt := now.UTC().Format("2006-01-02")
	sum := sha256.Sum256([]byte(ip + "|" + ua + "|" + daySalt + "|ams3d-anon"))
	return hex.EncodeToString(sum[:])[:24]
}

func extractReferrerDomain(ref, currentHost string) string {
	r := strings.TrimSpace(ref)
	if r == "" {
		return "direct"
	}
	u, err := url.Parse(r)
	if err != nil || u.Host == "" {
		return "direct"
	}
	h := strings.ToLower(u.Hostname())
	cur := strings.ToLower(strings.SplitN(currentHost, ":", 2)[0])
	if h == "" || h == cur {
		return "internal"
	}
	return strings.TrimPrefix(h, "www.")
}

func sanitizeStr(s string, maxLen int) string {
	s = strings.TrimSpace(s)
	if len(s) > maxLen {
		return s[:maxLen]
	}
	return s
}

var (
	pruneMu   sync.Mutex
	lastPrune time.Time
)

// RecordEvent writes a first-party analytics event cleanly into SQLite WAL.
func RecordEvent(ctx context.Context, in EventInput) error {
	if in.IsHealthcheck {
		return nil
	}
	evType := strings.TrimSpace(in.EventType)
	if !allowedEvents[evType] {
		return fmt.Errorf("unsupported eventType %q", evType)
	}

	isBot, deviceType, browser, osName := ParseUserAgent(in.UserAgent)
	if isBot && evType != "purchase" && evType != "custom_inquiry" {
		return nil
	}
	if evType == "purchase" && deviceType == "bot" {
		deviceType = "server"
		browser = "Checkout"
		osName = "Server"
	}

	now := time.Now()
	host := strings.ToLower(sanitizeStr(in.Host, 160))
	if idx := strings.Index(host, ":"); idx > 0 {
		host = host[:idx]
	}
	path := sanitizeStr(in.Path, 240)
	if path == "" {
		path = "/"
	}
	if strings.HasPrefix(path, "/admin") || strings.HasPrefix(path, "/api/") {
		return nil
	}

	refDom := extractReferrerDomain(in.Referrer, host)
	utmSrc := sanitizeStr(in.UtmSource, 80)
	if utmSrc == "" && refDom != "" && refDom != "direct" && refDom != "internal" {
		utmSrc = refDom
	}
	if utmSrc == "" {
		utmSrc = "direct"
	}
	utmMed := sanitizeStr(in.UtmMedium, 80)
	utmCamp := sanitizeStr(in.UtmCampaign, 100)

	visitor := VisitorHash(in.ClientIP, in.UserAgent, now)
	session := sanitizeStr(in.SessionID, 64)
	if session == "" {
		session = visitor
	}

	dur := in.DurationMs
	if dur < 0 {
		dur = 0
	}
	if dur > 1800000 { // Cap at 30 minutes per view
		dur = 1800000
	}

	conn, err := db.GetDB()
	if err != nil {
		return err
	}

	_, err = conn.Exec(`
		INSERT INTO analytics_events (
			id, event_type, host, microsite_id, path, product_id, order_id, revenue_paise,
			session_id, visitor_hash, referrer_domain, utm_source, utm_medium, utm_campaign,
			device_type, browser, os, duration_ms, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		"ae-"+strings.ReplaceAll(uuid.NewString(), "-", "")[:16],
		evType, host, sanitizeStr(in.MicrositeID, 64), path,
		sanitizeStr(in.ProductID, 64), sanitizeStr(in.OrderID, 64), max(0, in.RevenuePaise),
		session, visitor, refDom, utmSrc, utmMed, utmCamp,
		deviceType, browser, osName, dur, now.Unix(),
	)
	if err != nil {
		return err
	}

	// Best-effort retention cleanup (>180 days) once per hour
	pruneMu.Lock()
	shouldPrune := time.Since(lastPrune) > time.Hour
	if shouldPrune {
		lastPrune = time.Now()
	}
	pruneMu.Unlock()
	if shouldPrune {
		cutoff := now.AddDate(0, 0, -180).Unix()
		_, _ = conn.Exec(`DELETE FROM analytics_events WHERE created_at < ?`, cutoff)
	}

	return nil
}

func resolveWindow(rng string, now time.Time) (start, prevStart, prevEnd int64, bucketFmt string, hourly bool) {
	switch rng {
	case "24h":
		start = now.Add(-24 * time.Hour).Unix()
		prevEnd = start
		prevStart = now.Add(-48 * time.Hour).Unix()
		bucketFmt = "%Y-%m-%d %H:00"
		hourly = true
	case "30d":
		start = now.AddDate(0, 0, -30).Unix()
		prevEnd = start
		prevStart = now.AddDate(0, 0, -60).Unix()
		bucketFmt = "%Y-%m-%d"
	case "90d":
		start = now.AddDate(0, 0, -90).Unix()
		prevEnd = start
		prevStart = now.AddDate(0, 0, -180).Unix()
		bucketFmt = "%Y-%m-%d"
	case "all":
		start = 0
		prevEnd = 0
		prevStart = 0
		bucketFmt = "%Y-%m-%d"
	default: // 7d
		start = now.AddDate(0, 0, -7).Unix()
		prevEnd = start
		prevStart = now.AddDate(0, 0, -14).Unix()
		bucketFmt = "%Y-%m-%d"
	}
	return
}

func buildScopeClause(micrositeID string, alias string) (string, []any) {
	p := ""
	if alias != "" {
		p = alias + "."
	}
	switch strings.TrimSpace(micrositeID) {
	case "":
		return "", nil
	case "main":
		return fmt.Sprintf(" AND %smicrosite_id = ''", p), nil
	default:
		return fmt.Sprintf(" AND %smicrosite_id = ?", p), []any{strings.TrimSpace(micrositeID)}
	}
}

func calcDelta(curr, prev int64) MetricDelta {
	var pct float64
	if prev > 0 {
		pct = float64(curr-prev) * 100.0 / float64(prev)
	} else if curr > 0 {
		pct = 100.0
	}
	return MetricDelta{
		Current:  curr,
		Previous: prev,
		DeltaPct: float64(int(pct*10)) / 10.0,
	}
}

type periodSummary struct {
	pageViews      int64
	uniqueVisitors int64
	productViews   int64
	addToCarts     int64
	checkoutStarts int64
	whatsappClicks int64
	inquiries      int64
	orders         int64
	revenuePaise   int64
	avgDurationMs  int64
}

func fetchPeriodSummary(conn *sql.DB, start, end int64, scopeSQL string, scopeArgs []any) (periodSummary, error) {
	var s periodSummary
	args := []any{start, end}
	args = append(args, scopeArgs...)

	query := fmt.Sprintf(`
		SELECT
			COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0),
			COUNT(DISTINCT CASE WHEN event_type IN ('page_view', 'product_view') AND visitor_hash != '' THEN visitor_hash END),
			COALESCE(SUM(CASE WHEN event_type = 'product_view' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'add_to_cart' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'checkout_start' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'whatsapp_click' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'custom_inquiry' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN revenue_paise ELSE 0 END), 0),
			COALESCE(AVG(CASE WHEN event_type = 'page_exit' AND duration_ms > 0 THEN duration_ms END), 0)
		FROM analytics_events
		WHERE created_at >= ? AND created_at < ? %s
	`, scopeSQL)

	var avgF float64
	err := conn.QueryRow(query, args...).Scan(
		&s.pageViews, &s.uniqueVisitors, &s.productViews, &s.addToCarts,
		&s.checkoutStarts, &s.whatsappClicks, &s.inquiries,
		&s.orders, &s.revenuePaise, &avgF,
	)
	s.avgDurationMs = int64(avgF)
	return s, err
}

func QueryDashboard(ctx context.Context, filter DashboardFilter) (*DashboardResponse, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}

	rng := filter.Range
	if rng == "" {
		rng = "7d"
	}
	now := time.Now()
	endUnix := now.Unix() + 1
	startUnix, prevStartUnix, prevEndUnix, bucketFmt, hourly := resolveWindow(rng, now)
	scopeSQL, scopeArgs := buildScopeClause(filter.MicrositeID, "")

	cur, err := fetchPeriodSummary(conn, startUnix, endUnix, scopeSQL, scopeArgs)
	if err != nil {
		return nil, err
	}
	var prev periodSummary
	if rng != "all" {
		prev, _ = fetchPeriodSummary(conn, prevStartUnix, prevEndUnix, scopeSQL, scopeArgs)
	}

	// Active visitors in last 5 minutes
	fiveMinAgo := now.Add(-5 * time.Minute).Unix()
	var activeVisitors int64
	activeArgs := append([]any{fiveMinAgo}, scopeArgs...)
	_ = conn.QueryRow(
		fmt.Sprintf(`SELECT COUNT(DISTINCT visitor_hash) FROM analytics_events WHERE created_at >= ? %s`, scopeSQL),
		activeArgs...,
	).Scan(&activeVisitors)

	var convRate float64
	if cur.uniqueVisitors > 0 {
		convRate = float64(int(float64(cur.orders)*10000.0/float64(cur.uniqueVisitors))) / 100.0
	}
	var avgOrder int64
	if cur.orders > 0 {
		avgOrder = cur.revenuePaise / cur.orders
	}

	// Timeseries
	seriesArgs := append([]any{startUnix, endUnix}, scopeArgs...)
	sRows, err := conn.Query(fmt.Sprintf(`
		SELECT
			strftime('%s', created_at, 'unixepoch', 'localtime') AS bucket,
			COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0),
			COUNT(DISTINCT CASE WHEN event_type IN ('page_view', 'product_view') THEN visitor_hash END),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN revenue_paise ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'whatsapp_click' THEN 1 ELSE 0 END), 0)
		FROM analytics_events
		WHERE created_at >= ? AND created_at < ? %s
		GROUP BY bucket
		ORDER BY bucket ASC
	`, bucketFmt, scopeSQL), seriesArgs...)
	series := make([]SeriesPoint, 0)
	if err == nil {
		for sRows.Next() {
			var pt SeriesPoint
			if sRows.Scan(&pt.Bucket, &pt.PageViews, &pt.Visitors, &pt.Orders, &pt.RevenuePaise, &pt.Whatsapp) == nil {
				pt.Label = formatBucketLabel(pt.Bucket, hourly)
				series = append(series, pt)
			}
		}
		sRows.Close()
	}

	// Conversion Funnel
	topCount := max(1, cur.pageViews)
	intentCount := cur.addToCarts + cur.whatsappClicks
	funnel := []FunnelStep{
		{Key: "page_view", Label: "Store & Hero Page Visits", Count: cur.pageViews, PctOfTop: round1(float64(cur.pageViews) * 100 / float64(topCount))},
		{Key: "product_view", Label: "Product Views", Count: cur.productViews, PctOfTop: round1(float64(cur.productViews) * 100 / float64(topCount))},
		{Key: "intent", Label: "Add to Cart + WhatsApp", Count: intentCount, PctOfTop: round1(float64(intentCount) * 100 / float64(topCount))},
		{Key: "checkout_start", Label: "Reached Checkout", Count: cur.checkoutStarts, PctOfTop: round1(float64(cur.checkoutStarts) * 100 / float64(topCount))},
		{Key: "purchase", Label: "Orders Placed", Count: cur.orders, PctOfTop: round1(float64(cur.orders) * 100 / float64(topCount))},
	}

	// Domain / Microsite breakdown (unfiltered by scope so admin can compare all sites)
	domains := make([]DomainRow, 0)
	dRows, err := conn.Query(`
		SELECT
			COALESCE(NULLIF(a.microsite_id, ''), 'main') AS mkey,
			COALESCE(m.title, '') AS mtitle,
			COALESCE(m.subdomain, '') AS msub,
			COALESCE(m.custom_domain, '') AS mcustom,
			COALESCE(SUM(CASE WHEN a.event_type = 'page_view' THEN 1 ELSE 0 END), 0),
			COUNT(DISTINCT CASE WHEN a.event_type IN ('page_view', 'product_view') THEN a.visitor_hash END),
			COALESCE(SUM(CASE WHEN a.event_type = 'whatsapp_click' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'purchase' THEN a.revenue_paise ELSE 0 END), 0)
		FROM analytics_events a
		LEFT JOIN product_microsites m ON m.id = a.microsite_id
		WHERE a.created_at >= ? AND a.created_at < ?
		GROUP BY mkey
		ORDER BY 5 DESC
	`, startUnix, endUnix)
	if err == nil {
		for dRows.Next() {
			var dr DomainRow
			var mtitle, msub, mcustom string
			if dRows.Scan(&dr.Key, &mtitle, &msub, &mcustom, &dr.PageViews, &dr.Visitors, &dr.WhatsappClicks, &dr.Orders, &dr.RevenuePaise) == nil {
				if dr.Key == "main" {
					dr.Label = "Main Store"
					dr.Host = "ams4printing.com"
				} else {
					dr.Subdomain = msub
					dr.Label = mtitle
					if dr.Label == "" {
						dr.Label = msub
					}
					if mcustom != "" {
						dr.Host = mcustom
					} else if msub != "" {
						dr.Host = msub + ".ams4printing.com"
					}
				}
				if dr.Visitors > 0 {
					dr.ConversionRate = round2(float64(dr.Orders) * 100 / float64(dr.Visitors))
				}
				domains = append(domains, dr)
			}
		}
		dRows.Close()
	}

	// Top Pages
	topPages := make([]PageRow, 0)
	pRows, err := conn.Query(fmt.Sprintf(`
		SELECT path, COUNT(*), COUNT(DISTINCT visitor_hash)
		FROM analytics_events
		WHERE event_type = 'page_view' AND created_at >= ? AND created_at < ? %s
		GROUP BY path
		ORDER BY 2 DESC
		LIMIT 12
	`, scopeSQL), seriesArgs...)
	if err == nil {
		for pRows.Next() {
			var pr PageRow
			if pRows.Scan(&pr.Path, &pr.PageViews, &pr.Visitors) == nil {
				topPages = append(topPages, pr)
			}
		}
		pRows.Close()
	}

	// Top Products
	topProducts := make([]ProductRow, 0)
	aScopeSQL, _ := buildScopeClause(filter.MicrositeID, "a")
	prRows, err := conn.Query(fmt.Sprintf(`
		SELECT
			a.product_id,
			COALESCE(p.name, a.product_id),
			COALESCE(p.slug, ''),
			COALESCE(SUM(CASE WHEN a.event_type = 'product_view' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'add_to_cart' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'whatsapp_click' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN a.event_type = 'purchase' THEN a.revenue_paise ELSE 0 END), 0)
		FROM analytics_events a
		LEFT JOIN products p ON p.id = a.product_id
		WHERE a.product_id != '' AND a.created_at >= ? AND a.created_at < ? %s
		GROUP BY a.product_id
		ORDER BY 4 DESC, 8 DESC
		LIMIT 12
	`, aScopeSQL), seriesArgs...)
	if err == nil {
		for prRows.Next() {
			var row ProductRow
			if prRows.Scan(&row.ProductID, &row.Name, &row.Slug, &row.Views, &row.AddToCarts, &row.Whatsapp, &row.Orders, &row.RevenuePaise) == nil {
				if row.Views > 0 {
					row.ConvPct = round2(float64(row.Orders) * 100 / float64(row.Views))
				}
				topProducts = append(topProducts, row)
			}
		}
		prRows.Close()
	}

	// Traffic Sources & UTMs
	sources := make([]SourceRow, 0)
	srcRows, err := conn.Query(fmt.Sprintf(`
		SELECT
			COALESCE(NULLIF(utm_source, ''), 'direct'),
			COALESCE(utm_medium, ''),
			COALESCE(utm_campaign, ''),
			COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0),
			COUNT(DISTINCT visitor_hash),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN revenue_paise ELSE 0 END), 0)
		FROM analytics_events
		WHERE created_at >= ? AND created_at < ? %s
		GROUP BY 1, 2, 3
		ORDER BY 4 DESC, 7 DESC
		LIMIT 12
	`, scopeSQL), seriesArgs...)
	if err == nil {
		for srcRows.Next() {
			var sr SourceRow
			if srcRows.Scan(&sr.Source, &sr.Medium, &sr.Campaign, &sr.Visits, &sr.Visitors, &sr.Orders, &sr.Revenue) == nil {
				sources = append(sources, sr)
			}
		}
		srcRows.Close()
	}

	// Devices & Browsers
	devices := queryBreakdown(conn, "device_type", startUnix, endUnix, scopeSQL, scopeArgs)
	browsers := queryBreakdown(conn, "browser", startUnix, endUnix, scopeSQL, scopeArgs)

	// Recent live events
	recent := make([]RecentEvent, 0)
	recArgs := append([]any{}, scopeArgs...)
	recRows, err := conn.Query(fmt.Sprintf(`
		SELECT event_type, host, path, device_type, browser, created_at
		FROM analytics_events
		WHERE 1=1 %s
		ORDER BY created_at DESC
		LIMIT 15
	`, scopeSQL), recArgs...)
	if err == nil {
		for recRows.Next() {
			var re RecentEvent
			var ts int64
			if recRows.Scan(&re.EventType, &re.Host, &re.Path, &re.DeviceType, &re.Browser, &ts) == nil {
				re.CreatedAt = time.Unix(ts, 0).UTC().Format(time.RFC3339)
				recent = append(recent, re)
			}
		}
		recRows.Close()
	}

	return &DashboardResponse{
		Range:          rng,
		MicrositeID:    filter.MicrositeID,
		ActiveVisitors: activeVisitors,
		KPIs: KPIBundle{
			PageViews:       calcDelta(cur.pageViews, prev.pageViews),
			UniqueVisitors:  calcDelta(cur.uniqueVisitors, prev.uniqueVisitors),
			ProductViews:    calcDelta(cur.productViews, prev.productViews),
			AddToCarts:      calcDelta(cur.addToCarts, prev.addToCarts),
			WhatsappClicks:  calcDelta(cur.whatsappClicks, prev.whatsappClicks),
			Orders:          calcDelta(cur.orders, prev.orders),
			RevenuePaise:    calcDelta(cur.revenuePaise, prev.revenuePaise),
			ConversionRate:  convRate,
			AvgOrderPaise:   avgOrder,
			AvgEngagementMs: cur.avgDurationMs,
		},
		Series:       series,
		Funnel:       funnel,
		Domains:      domains,
		TopPages:     topPages,
		TopProducts:  topProducts,
		Sources:      sources,
		Devices:      devices,
		Browsers:     browsers,
		RecentEvents: recent,
	}, nil
}

func queryBreakdown(conn *sql.DB, col string, start, end int64, scopeSQL string, scopeArgs []any) []BreakdownItem {
	args := append([]any{start, end}, scopeArgs...)
	rows, err := conn.Query(fmt.Sprintf(`
		SELECT COALESCE(NULLIF(%s, ''), 'Unknown'), COUNT(DISTINCT visitor_hash)
		FROM analytics_events
		WHERE event_type = 'page_view' AND created_at >= ? AND created_at < ? %s
		GROUP BY 1
		ORDER BY 2 DESC
		LIMIT 6
	`, col, scopeSQL), args...)
	out := make([]BreakdownItem, 0)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var b BreakdownItem
		if rows.Scan(&b.Label, &b.Count) == nil {
			out = append(out, b)
		}
	}
	return out
}

func ExportCSV(ctx context.Context, filter DashboardFilter) (string, error) {
	dash, err := QueryDashboard(ctx, filter)
	if err != nil {
		return "", err
	}
	var buf bytes.Buffer
	w := csv.NewWriter(&buf)

	_ = w.Write([]string{"Section", "Name / Bucket", "Submetric / Host", "Views", "Visitors / Count", "Orders", "Revenue (INR)"})
	for _, pt := range dash.Series {
		_ = w.Write([]string{"Timeseries", pt.Bucket, pt.Label, fmt.Sprint(pt.PageViews), fmt.Sprint(pt.Visitors), fmt.Sprint(pt.Orders), fmt.Sprintf("%.2f", float64(pt.RevenuePaise)/100.0)})
	}
	for _, d := range dash.Domains {
		_ = w.Write([]string{"Domain", d.Label, d.Host, fmt.Sprint(d.PageViews), fmt.Sprint(d.Visitors), fmt.Sprint(d.Orders), fmt.Sprintf("%.2f", float64(d.RevenuePaise)/100.0)})
	}
	for _, p := range dash.TopProducts {
		_ = w.Write([]string{"Product", p.Name, p.Slug, fmt.Sprint(p.Views), fmt.Sprint(p.AddToCarts), fmt.Sprint(p.Orders), fmt.Sprintf("%.2f", float64(p.RevenuePaise)/100.0)})
	}
	for _, s := range dash.Sources {
		_ = w.Write([]string{"Source", s.Source, s.Medium + "/" + s.Campaign, fmt.Sprint(s.Visits), fmt.Sprint(s.Visitors), fmt.Sprint(s.Orders), fmt.Sprintf("%.2f", float64(s.Revenue)/100.0)})
	}
	w.Flush()
	return buf.String(), w.Error()
}

// MicrositeMiniStats fetches 7-day visits/orders/revenue per microsite for /admin/microsites cards.
type MiniStats struct {
	Views        int64 `json:"views"`
	Orders       int64 `json:"orders"`
	RevenuePaise int64 `json:"revenuePaise"`
}

func GetMicrosite7dStats(ctx context.Context) map[string]MiniStats {
	out := make(map[string]MiniStats)
	conn, err := db.GetDB()
	if err != nil {
		return out
	}
	since := time.Now().AddDate(0, 0, -7).Unix()
	rows, err := conn.Query(`
		SELECT microsite_id,
			COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN revenue_paise ELSE 0 END), 0)
		FROM analytics_events
		WHERE microsite_id != '' AND created_at >= ?
		GROUP BY microsite_id
	`, since)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var st MiniStats
		if rows.Scan(&id, &st.Views, &st.Orders, &st.RevenuePaise) == nil {
			out[id] = st
		}
	}
	return out
}

func formatBucketLabel(bucket string, hourly bool) string {
	if hourly {
		if len(bucket) >= 16 {
			return bucket[11:16]
		}
		return bucket
	}
	if len(bucket) >= 10 {
		return bucket[5:10]
	}
	return bucket
}

func round1(v float64) float64 { return float64(int(v*10)) / 10.0 }
func round2(v float64) float64 { return float64(int(v*100)) / 100.0 }
