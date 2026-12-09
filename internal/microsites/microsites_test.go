package microsites

import (
	"context"
	"path/filepath"
	"testing"

	"ams3d/internal/db"
)

func TestNormalizeSubdomainAndHostExtraction(t *testing.T) {
	if sub, err := NormalizeSubdomain("FMB"); err != nil || sub != "fmb" {
		t.Fatalf("NormalizeSubdomain(FMB) = %q, %v", sub, err)
	}
	if sub, err := NormalizeSubdomain("https://fmb.ams4printing.com"); err != nil || sub != "fmb" {
		t.Fatalf("NormalizeSubdomain(url) = %q, %v", sub, err)
	}
	if _, err := NormalizeSubdomain("admin"); err == nil {
		t.Fatal("expected reserved subdomain 'admin' to fail")
	}
	if _, err := NormalizeSubdomain("bad_sub!"); err == nil {
		t.Fatal("expected invalid chars in subdomain to fail")
	}

	if got := ExtractSubdomainForRoot("fmb.ams4printing.com:443", "ams4printing.com"); got != "fmb" {
		t.Fatalf("ExtractSubdomainForRoot = %q, want fmb", got)
	}
	if got := ExtractSubdomainForRoot("www.ams4printing.com", "ams4printing.com"); got != "" {
		t.Fatalf("expected empty for www, got %q", got)
	}
	if got := ExtractSubdomainForRoot("ams4printing.com", "ams4printing.com"); got != "" {
		t.Fatalf("expected empty for apex, got %q", got)
	}
}

func TestMicrositeCRUDAndHostLookup(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "ms_test.db"))

	conn, err := db.GetDB()
	if err != nil {
		t.Fatalf("GetDB: %v", err)
	}
	t.Cleanup(func() { _ = conn.Close() })

	_, err = conn.Exec(`
		INSERT INTO products (id, name, slug, sku, base_price_paise, lead_time_days, weight_grams, created_at, updated_at)
		VALUES ('prod-fmb', 'Flagship Model B', 'flagship-model-b', 'FMB-01', 129900, 2, 300, 1000, 1000)
	`)
	if err != nil {
		t.Fatalf("seed product: %v", err)
	}

	ctx := context.Background()
	ms, err := Create(ctx, UpsertInput{
		ProductID:       "prod-fmb",
		Subdomain:       "fmb",
		HeroHeadline:    "Flagship Model B",
		PromoBannerText: "Launch Offer: 15% Off",
		PromoCouponCode: "FMB15",
	})
	if err != nil {
		t.Fatalf("Create microsite: %v", err)
	}
	if ms.Subdomain != "fmb" || ms.ProductName != "Flagship Model B" {
		t.Fatalf("unexpected microsite: %+v", ms)
	}

	found, err := LookupByHost(ctx, "fmb.ams4printing.com", "https://ams4printing.com")
	if err != nil || found == nil || found.ID != ms.ID {
		t.Fatalf("LookupByHost failed: found=%+v err=%v", found, err)
	}

	notFound, err := LookupByHost(ctx, "ams4printing.com", "https://ams4printing.com")
	if err != nil || notFound != nil {
		t.Fatalf("expected nil for root domain, got %+v", notFound)
	}

	inactive := false
	updated, err := Update(ctx, ms.ID, UpsertInput{
		Title:  "FMB Pro",
		Active: &inactive,
	})
	if err != nil || updated.Active {
		t.Fatalf("Update failed: %+v err=%v", updated, err)
	}

	afterPause, _ := LookupByHost(ctx, "fmb.ams4printing.com", "https://ams4printing.com")
	if afterPause != nil {
		t.Fatal("expected inactive microsite to stop resolving by host")
	}

	if err := Delete(ctx, ms.ID); err != nil {
		t.Fatalf("Delete: %v", err)
	}
}
