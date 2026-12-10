package route

import (
	"fmt"
	"net/http"
	"strings"

	"ams3d/internal/catalog"
	"ams3d/internal/promotions"
	"ams3d/internal/settings"
)

func formatInr(paise int) string {
	if paise%100 == 0 {
		return fmt.Sprintf("INR %d", paise/100)
	}
	return fmt.Sprintf("INR %.2f", float64(paise)/100.0)
}

func GET(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	cfg, _ := settings.GetSiteConfig(ctx)
	products, _ := catalog.GetActiveProducts(ctx, false, "", false)
	categories, _ := catalog.GetActiveCategories(ctx)
	colors, _ := catalog.GetActiveColors(ctx)
	coupons, _ := promotions.GetPublicCheckoutCoupons(ctx)

	base := strings.TrimRight(cfg.Seo.SiteUrl, "/")
	if base == "" {
		base = "https://ams4printing.com"
	}

	var b strings.Builder
	b.WriteString("# " + cfg.Brand.BusinessName + "\n\n")
	b.WriteString("> " + cfg.Brand.Tagline + ". " + cfg.Seo.MetaDescription + "\n\n")

	b.WriteString("## Contact & Workshop Details\n")
	b.WriteString("- Website: " + base + "/\n")
	locParts := make([]string, 0, 5)
	for _, part := range []string{cfg.Contact.AddressLine, cfg.Contact.City, cfg.Contact.State, cfg.Contact.Pincode, cfg.Contact.Country} {
		if strings.TrimSpace(part) != "" {
			locParts = append(locParts, strings.TrimSpace(part))
		}
	}
	b.WriteString("- Location: " + strings.Join(locParts, ", ") + "\n")
	b.WriteString("- Email: " + cfg.Contact.Email + "\n")
	b.WriteString("- Phone / WhatsApp: " + cfg.Contact.Phone + " / +" + cfg.Contact.WhatsappNumber + "\n")
	b.WriteString("- Working Hours: " + cfg.Contact.HoursWeekday + " | " + cfg.Contact.HoursWeekend + "\n")
	if len(cfg.Contact.InstagramHandles) > 0 {
		b.WriteString("- Instagram: @" + strings.Join(cfg.Contact.InstagramHandles, ", @") + "\n")
	}
	b.WriteString("\n")

	b.WriteString("## Core Navigation\n")
	b.WriteString("- Full Catalog: " + base + "/products\n")
	if cfg.Cultural.Enabled {
		b.WriteString("- Cultural & Faith Collection (" + cfg.Cultural.NavLabel + "): " + base + "/cultural\n")
	}
	b.WriteString("- Request Custom 3D Print Quote (STL/3MF/Logo): " + base + "/custom-order\n")
	b.WriteString("- Track Live Print Order: " + base + "/track-order\n")
	b.WriteString("- Pickup Address & Map Pin: " + base + "/contact\n\n")

	if len(categories) > 0 {
		b.WriteString("## Product Categories\n")
		for _, c := range categories {
			b.WriteString(fmt.Sprintf("- **%s**: %s (%s/products?category=%s)\n", c.Name, c.Description, base, c.Slug))
		}
		b.WriteString("\n")
	}

	if cfg.Cultural.Enabled && len(cfg.Cultural.Traditions) > 0 {
		b.WriteString("## Multi-Faith Cultural & Heritage Traditions\n")
		for _, tr := range cfg.Cultural.Traditions {
			b.WriteString(fmt.Sprintf("- **%s**: %s\n", tr.Label, tr.Description))
		}
		b.WriteString("\n")
	}

	if len(products) > 0 {
		b.WriteString("## Customizable 3D Printed Products\n")
		for _, p := range products {
			b.WriteString(fmt.Sprintf("- **%s** (%s) — %s — Lead time %d working days — %s/products/%s\n",
				p.Name, p.SKU, formatInr(p.BasePricePaise), p.LeadTimeDays, base, p.Slug))
		}
		b.WriteString("\n")
	}

	if len(colors) > 0 {
		b.WriteString("## Filament Materials & Colors\n")
		for _, col := range colors {
			b.WriteString(fmt.Sprintf("- %s (%s %s, %s)\n", col.Name, col.MaterialType, col.Finish, col.Hex))
		}
		b.WriteString("\n")
	}

	if len(coupons) > 0 {
		b.WriteString("## Active Promotional Offers\n")
		for _, cp := range coupons {
			b.WriteString(fmt.Sprintf("- Code `%s`: %s", cp.Code, cp.Title))
			if cp.Description != "" {
				b.WriteString(" — " + cp.Description)
			}
			b.WriteString("\n")
		}
		b.WriteString("\n")
	}

	if len(cfg.Homepage.Faqs) > 0 {
		b.WriteString("## Frequently Asked Questions\n")
		for _, faq := range cfg.Homepage.Faqs {
			b.WriteString(fmt.Sprintf("### %s\n%s\n\n", faq.Question, faq.Answer))
		}
	}

	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(b.String()))
}
