package settings

import "testing"

func TestNormalizeConfigResolvesCityAndUpgradesLegacyCopy(t *testing.T) {
	cfg := DefaultSiteConfig()
	cfg.Contact.City = "Secunderabad"
	cfg.Homepage.HeroSubtitle = "Multi-color nameplates, personalized gifts, and precision studio gear extruded to order in Bengaluru."
	cfg.Homepage.AnnouncementBar = "Made-to-order 3D prints dispatched across India in 3-5 working days"
	cfg.Cultural.HomeBody = "Custom calligraphy plaques across all traditions—printed cleanly."

	normalizeConfig(&cfg)

	wantHero := "Multi-color nameplates, personalized gifts, and desk items printed to order in Secunderabad."
	if cfg.Homepage.HeroSubtitle != wantHero {
		t.Fatalf("HeroSubtitle = %q, want %q", cfg.Homepage.HeroSubtitle, wantHero)
	}

	wantAnn := "Made-to-order 3D prints shipped across India in 2 to 4 working days"
	if cfg.Homepage.AnnouncementBar != wantAnn {
		t.Fatalf("AnnouncementBar = %q, want %q", cfg.Homepage.AnnouncementBar, wantAnn)
	}

	wantCultural := "Custom calligraphy plaques for all traditions, printed cleanly."
	if cfg.Cultural.HomeBody != wantCultural {
		t.Fatalf("Cultural.HomeBody = %q, want %q", cfg.Cultural.HomeBody, wantCultural)
	}
}
