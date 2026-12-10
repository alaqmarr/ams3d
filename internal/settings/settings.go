package settings

import (
	"context"
	"database/sql"
	"encoding/json"
	"os"
	"regexp"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/db"
)

type FaqItem struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

type ProcessStep struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

type BrandConfig struct {
	BusinessName   string `json:"businessName"`
	Tagline        string `json:"tagline"`
	DevelopedBy    string `json:"developedBy"`
	LogoUrl        string `json:"logoUrl"`
	LogoDarkUrl    string `json:"logoDarkUrl"`
	FaviconUrl     string `json:"faviconUrl"`
	CurrencySymbol string `json:"currencySymbol"`
	CurrencyCode   string `json:"currencyCode"`
}

type ContactConfig struct {
	Email            string   `json:"email"`
	Phone            string   `json:"phone"`
	WhatsappNumber   string   `json:"whatsappNumber"`
	AddressLine      string   `json:"addressLine"`
	City             string   `json:"city"`
	State            string   `json:"state"`
	Pincode          string   `json:"pincode"`
	Country          string   `json:"country"`
	StudioLat        float64  `json:"studioLat"`
	StudioLng        float64  `json:"studioLng"`
	HoursWeekday     string   `json:"hoursWeekday"`
	HoursWeekend     string   `json:"hoursWeekend"`
	GstNumber        string   `json:"gstNumber"`
	InstagramUrl     string   `json:"instagramUrl"`
	InstagramHandles []string `json:"instagramHandles"`
	YoutubeUrl       string   `json:"youtubeUrl"`
}

type ThemeConfig struct {
	Bg            string `json:"bg"`
	Surface       string `json:"surface"`
	SurfaceSubtle string `json:"surfaceSubtle"`
	SurfaceDark   string `json:"surfaceDark"`
	Ink           string `json:"ink"`
	InkMuted      string `json:"inkMuted"`
	Border        string `json:"border"`
	Accent        string `json:"accent"`
	AccentHover   string `json:"accentHover"`
}

type HomepageConfig struct {
	AnnouncementBar   string        `json:"announcementBar"`
	HeroTitle         string        `json:"heroTitle"`
	HeroSubtitle      string        `json:"heroSubtitle"`
	HeroPrimaryCta    string        `json:"heroPrimaryCta"`
	HeroSecondaryCta  string        `json:"heroSecondaryCta"`
	HeroDefaultText   string        `json:"heroDefaultText"`
	FeaturedHeading   string        `json:"featuredHeading"`
	FeaturedSubheading string       `json:"featuredSubheading"`
	FilamentHeading   string        `json:"filamentHeading"`
	FilamentSubheading string       `json:"filamentSubheading"`
	ProcessHeading    string        `json:"processHeading"`
	ProcessSteps      []ProcessStep `json:"processSteps"`
	CustomCtaHeading  string        `json:"customCtaHeading"`
	CustomCtaBody     string        `json:"customCtaBody"`
	Faqs              []FaqItem     `json:"faqs"`
}

type SeoConfig struct {
	SiteUrl         string `json:"siteUrl"`
	MetaTitle       string `json:"metaTitle"`
	MetaDescription string `json:"metaDescription"`
	Keywords        string `json:"keywords"`
	OgImageUrl      string `json:"ogImageUrl"`
}

type CulturalTradition struct {
	ID          string   `json:"id"`
	Label       string   `json:"label"`
	Description string   `json:"description"`
	Keywords    []string `json:"keywords"`
}

type CulturalConfig struct {
	Enabled        bool                `json:"enabled"`
	NavLabel       string              `json:"navLabel"`
	Eyebrow        string              `json:"eyebrow"`
	HeroTitle      string              `json:"heroTitle"`
	HeroSubtitle   string              `json:"heroSubtitle"`
	HeroImageUrl   string              `json:"heroImageUrl"`
	HeroStripLeft  string              `json:"heroStripLeft"`
	HeroStripRight string              `json:"heroStripRight"`
	WhatsappPrompt string              `json:"whatsappPrompt"`
	HomeHeading    string              `json:"homeHeading"`
	HomeBody       string              `json:"homeBody"`
	HomeCtaLabel   string              `json:"homeCtaLabel"`
	Traditions     []CulturalTradition `json:"traditions"`
}

type ShippingConfig struct {
	StudioOriginPincode string `json:"studioOriginPincode"`
	DefaultCountry      string `json:"defaultCountry"`
	AllowCod            bool   `json:"allowCod"`
	UpiId               string `json:"upiId"`
	UpiDisplayName      string `json:"upiDisplayName"`
}

type SiteConfig struct {
	Brand    BrandConfig    `json:"brand"`
	Contact  ContactConfig  `json:"contact"`
	Theme    ThemeConfig    `json:"theme"`
	Homepage HomepageConfig `json:"homepage"`
	Seo      SeoConfig      `json:"seo"`
	Cultural CulturalConfig `json:"cultural"`
	Shipping ShippingConfig `json:"shipping"`
}

const settingsCacheKey = "site_config:v2"

// DefaultSiteConfig returns a fresh copy of DEFAULT_SITE_CONFIG from src/lib/settings.ts.
func DefaultSiteConfig() SiteConfig {
	siteURL := os.Getenv("NEXT_PUBLIC_SITE_URL")
	if siteURL == "" {
		siteURL = "https://ams4printing.com"
	}
	return SiteConfig{
		Brand: BrandConfig{
			BusinessName:   "AMS 3D Printing",
			Tagline:        "Ideas to reality, layer by layer",
			DevelopedBy:    "RapidShift Labs",
			LogoUrl:        "/brand/ams3d-logo-light.jpg",
			LogoDarkUrl:    "/brand/ams3d-logo-dark.jpg",
			FaviconUrl:     "/brand/ams3d-logo-dark.jpg",
			CurrencySymbol: "₹",
			CurrencyCode:   "INR",
		},
		Contact: ContactConfig{
			Email:            "hello@ams4printing.com",
			Phone:            "+91 00000 00000",
			WhatsappNumber:   "910000000000",
			AddressLine:      "",
			City:             "Secunderabad",
			State:            "Telangana",
			Pincode:          "500015",
			Country:          "India",
			StudioLat:        17.4399,
			StudioLng:        78.4983,
			HoursWeekday:     "Mon to Sat: 9:30 AM to 7:00 PM",
			HoursWeekend:     "Sunday: Messages & Pickup by Appointment",
			GstNumber:        "",
			InstagramUrl:     "https://instagram.com/ams3d.in",
			InstagramHandles: []string{"ams3d.in", "ams3d.store", "ams3d.shop"},
			YoutubeUrl:       "",
		},
		Theme: ThemeConfig{
			Bg:            "#F6F4EF",
			Surface:       "#FFFFFF",
			SurfaceSubtle: "#EDE9E0",
			SurfaceDark:   "#141413",
			Ink:           "#161513",
			InkMuted:      "#5C5850",
			Border:        "#DCD6CA",
			Accent:        "#C44300",
			AccentHover:   "#A63800",
		},
		Homepage: HomepageConfig{
			AnnouncementBar:    "Custom 3D prints made to order in {city} · Shipped across India",
			HeroTitle:          "Custom 3D prints made with your name",
			HeroSubtitle:       "Multi-color nameplates, custom gifts, and desk items printed to order in {city}.",
			HeroPrimaryCta:     "Shop all items",
			HeroSecondaryCta:   "Request a custom print",
			HeroDefaultText:    "Your Name",
			FeaturedHeading:    "Popular prints",
			FeaturedSubheading: "Pick an item, choose your colors, and add your own name or artwork.",
			FilamentHeading:    "Colors you can pick",
			FilamentSubheading: "PLA+, PETG, Silk, and Wood-Fill filaments printed to order.",
			ProcessHeading:     "How your order is made",
			ProcessSteps: []ProcessStep{
				{Title: "Pick colors & text", Description: "Type your name, pick a size and colors, or upload a reference image on the product page."},
				{Title: "Design & file check", Description: "Your text, sizing, and color layout are checked before printing starts."},
				{Title: "Printed & checked by hand", Description: "Printed to order in multi-color, checked by hand, and packed safely for delivery."},
				{Title: "PIN code & map delivery", Description: "Enter your PIN code and drop a map pin at checkout so delivery reaches your door."},
			},
			CustomCtaHeading: "Need a custom design, logo, or small batch?",
			CustomCtaBody:    "Send your 3D file or a simple sketch for material options and an honest quote.",
			Faqs: []FaqItem{
				{Question: "How long does a custom 3D printed order take to ship?", Answer: "Most single custom items take 2 to 4 working days to print before dispatch. Multi-item or custom-designed orders may take a little longer."},
				{Question: "Can I preview colors and custom text before ordering?", Answer: "Yes. Customizable listings let you choose base and accent colors, enter text, or attach reference files."},
				{Question: "Why does checkout ask for a map pin alongside my PIN code?", Answer: "Dropping a map pin helps the courier find exact buildings, apartments, and tech parks without confusion."},
				{Question: "Can I order a small batch or custom gift set?", Answer: "Yes, small batches and custom gift sets are welcome. Share your quantity and timeline on WhatsApp or via the custom request form to check lead time."},
			},
		},
		Seo: SeoConfig{
			SiteUrl:         siteURL,
			MetaTitle:       "AMS 3D Printing | Custom Personalized 3D Printed Items",
			MetaDescription: "Order custom 3D printed nameplates, gifts, cultural pieces, and desk stands with your text, colors, and size.",
			Keywords:        "AMS 3D Printing, custom 3D printing, personalized 3D nameplates, custom 3D gifts, 3D print service India",
			OgImageUrl:      "",
		},
		Cultural: CulturalConfig{
			Enabled:        true,
			NavLabel:       "Cultural",
			Eyebrow:        "All Faiths & Cultural Heritage",
			HeroTitle:      "Cultural & faith-inspired 3D prints",
			HeroSubtitle:   "Custom calligraphy frames, sacred symbols, festive lanterns, family nameplates, and gifts for Islamic, Christian, Sikh, Hindu, Buddhist, Jain, and regional traditions.",
			HeroImageUrl:   "/showcase/cultural-plaque.jpg",
			HeroStripLeft:  "Smooth 0.12 mm finish · Matte white, walnut & silk gold",
			HeroStripRight: "Custom scripts, family names & gift orders on WhatsApp",
			WhatsappPrompt: "custom cultural or faith items, calligraphy frames, family nameplates, or personalized gifts",
			HomeHeading:    "Cultural, faith & heritage 3D prints",
			HomeBody:       "Custom calligraphy plaques, festive lanterns, faith keepsakes, and family nameplates for all traditions, printed with crisp detail in matte white, walnut, and silk gold.",
			HomeCtaLabel:   "Browse Cultural Collection",
			Traditions: []CulturalTradition{
				{ID: "islamic", Label: "Islamic & Eid", Description: "Arabic calligraphy plaques, crescent lanterns, and Eid gift keepsakes.", Keywords: []string{"islamic", "eid", "ramadan", "allah", "bismillah", "ayatul", "kursi", "crescent", "mosque", "calligraphy", "arabic", "lantern", "fanous"}},
				{ID: "christian", Label: "Christian & Christmas", Description: "Minimalist crosses, nativity scenes, scriptural plaques, and ornaments.", Keywords: []string{"christian", "cross", "crucifix", "christmas", "nativity", "angel", "bible", "church", "star"}},
				{ID: "sikh", Label: "Sikh & Gurpurab", Description: "Khanda emblems, Ik Onkar panels, and Gurmukhi home plaques.", Keywords: []string{"sikh", "khanda", "ek onkar", "ik onkar", "gurpurab", "waheguru", "gurmukhi"}},
				{ID: "hindu", Label: "Hindu & Diwali", Description: "Mandir sculptures, shadow diya lanterns, and shikhara models.", Keywords: []string{"hindu", "ganesha", "murti", "mandir", "diya", "diwali", "om", "temple", "lotus", "shikhara"}},
				{ID: "buddhist-jain", Label: "Buddhist & Jain", Description: "Calm meditation statues, stupa forms, and sacred script plaques.", Keywords: []string{"buddha", "buddhist", "jain", "stupa", "navkar", "ahimsa", "dharma", "meditation"}},
				{ID: "heritage", Label: "Family & Heritage", Description: "Custom entrance nameplates, housewarming plaques, and regional motifs.", Keywords: []string{"plaque", "nameplate", "entrance", "family", "heritage", "housewarming", "wedding", "gift"}},
			},
		},
		Shipping: ShippingConfig{
			StudioOriginPincode: "500015",
			DefaultCountry:      "India",
			AllowCod:            true,
			UpiId:               "",
			UpiDisplayName:      "AMS 3D Printing",
		},
	}
}

func mergeRawSection(target any, raw string) {
	if raw == "" {
		return
	}
	_ = json.Unmarshal([]byte(raw), target)
}

var (
	reCityTokenDouble = regexp.MustCompile(`(?i)\{\{city\}\}`)
	reCityTokenSingle = regexp.MustCompile(`(?i)\{city\}`)
	reLegacyInCity    = regexp.MustCompile(`(?i)\bin\s+(Bengaluru|Bangalore)\b`)
	reLegacyGear      = regexp.MustCompile(`(?i)precision studio gear extruded to order`)
	reLegacyStands    = regexp.MustCompile(`(?i)\bstudio stands\b`)
	reLegacyExtruded  = regexp.MustCompile(`(?i)extruded to order`)
	reLegacyDispatch  = regexp.MustCompile(`(?i)dispatched across India in 3[–-]5 working days`)
	reLegacyTradition = regexp.MustCompile(`(?i)across all traditions\s*[—–]\s*printed`)
	reLegacyMachines  = regexp.MustCompile(`(?i)calibrated multi-color machines|protective foam`)
)

func resolveDynamicCopy(text, city string) string {
	if text == "" {
		return text
	}
	trimmed := strings.TrimSpace(city)
	targetCity := trimmed
	if targetCity == "" {
		targetCity = "India"
	}
	out := reCityTokenDouble.ReplaceAllString(text, targetCity)
	out = reCityTokenSingle.ReplaceAllString(out, targetCity)

	if trimmed != "" && !strings.EqualFold(trimmed, "Bengaluru") && !strings.EqualFold(trimmed, "Bangalore") {
		out = reLegacyInCity.ReplaceAllString(out, "in "+trimmed)
	}

	out = reLegacyGear.ReplaceAllString(out, "desk items printed to order")
	out = reLegacyStands.ReplaceAllString(out, "desk stands")
	out = reLegacyExtruded.ReplaceAllString(out, "printed to order")
	out = reLegacyDispatch.ReplaceAllString(out, "shipped across India in 2 to 4 working days")
	out = reLegacyTradition.ReplaceAllString(out, "for all traditions, printed")
	return out
}

func normalizeConfig(cfg *SiteConfig) {
	def := DefaultSiteConfig()
	if strings.EqualFold(strings.TrimSpace(cfg.Contact.AddressLine), "Studio 14, Makers Industrial Estate") {
		cfg.Contact.AddressLine = ""
	}
	if strings.EqualFold(strings.TrimSpace(cfg.Contact.HoursWeekend), "Sunday: Custom Print Queue Only") {
		cfg.Contact.HoursWeekend = "Sunday: Messages & Pickup by Appointment"
	}
	if len(cfg.Contact.InstagramHandles) == 0 {
		cfg.Contact.InstagramHandles = def.Contact.InstagramHandles
	}
	if len(cfg.Homepage.ProcessSteps) == 0 {
		cfg.Homepage.ProcessSteps = def.Homepage.ProcessSteps
	}
	if len(cfg.Homepage.Faqs) == 0 {
		cfg.Homepage.Faqs = def.Homepage.Faqs
	}
	if len(cfg.Cultural.Traditions) == 0 {
		cfg.Cultural.Traditions = def.Cultural.Traditions
	}

	city := cfg.Contact.City
	if strings.TrimSpace(city) == "" {
		city = def.Contact.City
	}

	for i := range cfg.Homepage.ProcessSteps {
		if cfg.Homepage.ProcessSteps[i].Title == "File check & slicing" {
			cfg.Homepage.ProcessSteps[i].Title = "Design & file check"
			cfg.Homepage.ProcessSteps[i].Description = "Your text, sizing, and color layout are checked before printing starts."
		} else if cfg.Homepage.ProcessSteps[i].Title == "Print & inspection" || reLegacyMachines.MatchString(cfg.Homepage.ProcessSteps[i].Description) {
			cfg.Homepage.ProcessSteps[i].Title = "Printed & checked by hand"
			cfg.Homepage.ProcessSteps[i].Description = "Printed to order in multi-color, checked by hand, and packed safely for delivery."
		}
	}

	if cfg.Homepage.ProcessHeading == "How an order gets printed" || cfg.Homepage.ProcessHeading == "How we make your order" {
		cfg.Homepage.ProcessHeading = "How your order is made"
	}
	if cfg.Homepage.FilamentSubheading == "All spools stay in dry storage for clean walls and consistent color." {
		cfg.Homepage.FilamentSubheading = "PLA+, PETG, Silk, and Wood-Fill filaments printed to order."
	}
	if cfg.Homepage.CustomCtaHeading == "Need a custom part, logo, or bulk batch?" {
		cfg.Homepage.CustomCtaHeading = "Need a custom design, logo, or small batch?"
	}
	if cfg.Homepage.CustomCtaBody == "Send your STL file or sketch for material advice and an itemized quote." {
		cfg.Homepage.CustomCtaBody = "Send your 3D file or a simple sketch for material options and an honest quote."
	}
	if strings.EqualFold(strings.TrimSpace(cfg.Theme.Accent), "#EA5B0C") {
		cfg.Theme.Accent = "#C44300"
	}
	if strings.EqualFold(strings.TrimSpace(cfg.Theme.AccentHover), "#C94A06") {
		cfg.Theme.AccentHover = "#A63800"
	}
	if cfg.Homepage.HeroDefaultText == "Aarav Studio" {
		cfg.Homepage.HeroDefaultText = "Your Name"
	}

	cfg.Homepage.AnnouncementBar = resolveDynamicCopy(cfg.Homepage.AnnouncementBar, city)
	cfg.Homepage.HeroSubtitle = resolveDynamicCopy(cfg.Homepage.HeroSubtitle, city)
	cfg.Seo.MetaDescription = resolveDynamicCopy(cfg.Seo.MetaDescription, city)
	cfg.Cultural.HeroSubtitle = resolveDynamicCopy(cfg.Cultural.HeroSubtitle, city)
	cfg.Cultural.HomeBody = resolveDynamicCopy(cfg.Cultural.HomeBody, city)
	cfg.Cultural.WhatsappPrompt = resolveDynamicCopy(cfg.Cultural.WhatsappPrompt, city)
}

// GetSiteConfig loads merged site_settings from Redis or SQLite.
func GetSiteConfig(ctx context.Context) (SiteConfig, error) {
	if cached, ok := cache.Get[SiteConfig](ctx, settingsCacheKey); ok {
		return cached, nil
	}

	conn, err := db.GetDB()
	if err != nil {
		return DefaultSiteConfig(), err
	}

	cfg := DefaultSiteConfig()
	rows, err := conn.Query(`SELECT key, value_json FROM site_settings`)
	if err != nil {
		return cfg, nil
	}
	defer rows.Close()

	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			continue
		}
		switch k {
		case "brand":
			mergeRawSection(&cfg.Brand, v)
		case "contact":
			mergeRawSection(&cfg.Contact, v)
		case "theme":
			mergeRawSection(&cfg.Theme, v)
		case "homepage":
			mergeRawSection(&cfg.Homepage, v)
		case "seo":
			mergeRawSection(&cfg.Seo, v)
		case "cultural":
			mergeRawSection(&cfg.Cultural, v)
		case "shipping":
			mergeRawSection(&cfg.Shipping, v)
		}
	}

	normalizeConfig(&cfg)
	cache.Set(ctx, settingsCacheKey, cfg, 300*time.Second)
	return cfg, nil
}

// SaveSiteConfigSection persists one section JSON in site_settings and invalidates cache.
func SaveSiteConfigSection(ctx context.Context, section string, value any) error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	raw, err := json.Marshal(value)
	if err != nil {
		return err
	}
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO site_settings (key, value_json, updated_at)
		VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
	`, section, string(raw), now)
	if err != nil {
		return err
	}
	cache.InvalidatePrefix(ctx, "site_config")
	return nil
}

// MergeAndSaveSiteConfig deep-merges partial raw JSON sections onto current config and saves all sections.
func MergeAndSaveSiteConfig(ctx context.Context, rawSections map[string]json.RawMessage) (SiteConfig, error) {
	current, err := GetSiteConfig(ctx)
	if err != nil {
		return current, err
	}

	if b, ok := rawSections["brand"]; ok {
		_ = json.Unmarshal(b, &current.Brand)
	}
	if b, ok := rawSections["contact"]; ok {
		_ = json.Unmarshal(b, &current.Contact)
	}
	if b, ok := rawSections["theme"]; ok {
		_ = json.Unmarshal(b, &current.Theme)
	}
	if b, ok := rawSections["homepage"]; ok {
		_ = json.Unmarshal(b, &current.Homepage)
	}
	if b, ok := rawSections["seo"]; ok {
		_ = json.Unmarshal(b, &current.Seo)
	}
	if b, ok := rawSections["cultural"]; ok {
		_ = json.Unmarshal(b, &current.Cultural)
	}
	if b, ok := rawSections["shipping"]; ok {
		_ = json.Unmarshal(b, &current.Shipping)
	}

	normalizeConfig(&current)

	conn, err := db.GetDB()
	if err != nil {
		return current, err
	}
	now := time.Now().Unix()
	pairs := []struct {
		key string
		val any
	}{
		{"brand", current.Brand},
		{"contact", current.Contact},
		{"theme", current.Theme},
		{"homepage", current.Homepage},
		{"seo", current.Seo},
		{"cultural", current.Cultural},
		{"shipping", current.Shipping},
	}

	tx, err := conn.Begin()
	if err != nil {
		return current, err
	}
	defer func() { _ = tx.Rollback() }()

	if err := saveSectionTx(tx, now, pairs); err != nil {
		return current, err
	}
	if err := tx.Commit(); err != nil {
		return current, err
	}

	cache.InvalidatePrefix(ctx, "site_config")
	return current, nil
}

func saveSectionTx(tx *sql.Tx, now int64, pairs []struct {
	key string
	val any
}) error {
	stmt, err := tx.Prepare(`
		INSERT INTO site_settings (key, value_json, updated_at)
		VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
	`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, p := range pairs {
		raw, err := json.Marshal(p.val)
		if err != nil {
			return err
		}
		if _, err := stmt.Exec(p.key, string(raw), now); err != nil {
			return err
		}
	}
	return nil
}
