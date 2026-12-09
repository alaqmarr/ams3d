package analytics

import (
	"context"
	"path/filepath"
	"testing"

	"ams3d/internal/db"
)

func TestParseUserAgentAndVisitorHash(t *testing.T) {
	if isBot, _, _, _ := ParseUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)"); !isBot {
		t.Fatal("expected Googlebot to be detected as bot")
	}
	isBot, dev, br, osName := ParseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1")
	if isBot || dev != "mobile" || br != "Safari" || osName != "iOS" {
		t.Fatalf("unexpected UA parse: bot=%v dev=%s br=%s os=%s", isBot, dev, br, osName)
	}
}

func TestRecordEventAndQueryDashboard(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "analytics_test.db"))

	conn, err := db.GetDB()
	if err != nil {
		t.Fatalf("GetDB: %v", err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	_, _ = conn.Exec(`INSERT INTO products (id, name, slug, sku, base_price_paise, lead_time_days, weight_grams, created_at, updated_at) VALUES ('p1', 'Nameplate', 'nameplate', 'NP1', 69900, 2, 200, 1000, 1000)`)
	_, _ = conn.Exec(`INSERT INTO product_microsites (id, product_id, subdomain, title, created_at, updated_at) VALUES ('ms-1', 'p1', 'fmb', 'FMB Page', 1000, 1000)`)

	ctx := context.Background()
	ua := "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36"

	for _, ev := range []EventInput{
		{EventType: "page_view", Host: "fmb.ams4printing.com", MicrositeID: "ms-1", Path: "/", SessionID: "s1", UtmSource: "instagram", ClientIP: "1.2.3.4", UserAgent: ua},
		{EventType: "product_view", Host: "fmb.ams4printing.com", MicrositeID: "ms-1", Path: "/", ProductID: "p1", SessionID: "s1", ClientIP: "1.2.3.4", UserAgent: ua},
		{EventType: "add_to_cart", Host: "fmb.ams4printing.com", MicrositeID: "ms-1", Path: "/", ProductID: "p1", SessionID: "s1", ClientIP: "1.2.3.4", UserAgent: ua},
		{EventType: "whatsapp_click", Host: "fmb.ams4printing.com", MicrositeID: "ms-1", Path: "/", ProductID: "p1", SessionID: "s1", ClientIP: "1.2.3.4", UserAgent: ua},
		{EventType: "purchase", Host: "fmb.ams4printing.com", MicrositeID: "ms-1", Path: "/checkout", ProductID: "p1", OrderID: "ord-1", RevenuePaise: 89900, SessionID: "s1", ClientIP: "1.2.3.4", UserAgent: ua},
		// Bot should be ignored
		{EventType: "page_view", Host: "ams4printing.com", Path: "/", UserAgent: "Googlebot/2.1"},
	} {
		if err := RecordEvent(ctx, ev); err != nil {
			t.Fatalf("RecordEvent(%s): %v", ev.EventType, err)
		}
	}

	dash, err := QueryDashboard(ctx, DashboardFilter{Range: "7d", MicrositeID: "ms-1"})
	if err != nil {
		t.Fatalf("QueryDashboard: %v", err)
	}
	if dash.KPIs.PageViews.Current != 1 || dash.KPIs.Orders.Current != 1 || dash.KPIs.RevenuePaise.Current != 89900 {
		t.Fatalf("unexpected KPIs: %+v", dash.KPIs)
	}
	if dash.KPIs.WhatsappClicks.Current != 1 || dash.KPIs.UniqueVisitors.Current != 1 {
		t.Fatalf("unexpected funnel KPIs: %+v", dash.KPIs)
	}

	stats := GetMicrosite7dStats(ctx)
	if stats["ms-1"].Views != 1 || stats["ms-1"].RevenuePaise != 89900 {
		t.Fatalf("unexpected mini stats: %+v", stats)
	}
}
