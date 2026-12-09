package route

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"net/http"
	"strings"

	"ams3d/internal/catalog"
	"ams3d/internal/httpx"
	"ams3d/internal/settings"
)

func cleanCSV(s string) string {
	s = strings.ReplaceAll(s, "\r\n", " ")
	s = strings.ReplaceAll(s, "\n", " ")
	return strings.TrimSpace(s)
}

func GET(w http.ResponseWriter, r *http.Request) {
	cfg, err := settings.GetSiteConfig(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	products, err := catalog.GetActiveProducts(r.Context(), false, "", false)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	baseURL := strings.TrimRight(cfg.Seo.SiteUrl, "/")
	if baseURL == "" {
		baseURL = "https://ams4printing.com"
	}
	currency := cfg.Brand.CurrencyCode
	if currency == "" {
		currency = "INR"
	}

	var buf bytes.Buffer
	cw := csv.NewWriter(&buf)
	_ = cw.Write([]string{
		"id",
		"title",
		"description",
		"availability",
		"condition",
		"price",
		"link",
		"image_link",
		"brand",
		"google_product_category",
		"custom_label_0",
	})

	for _, p := range products {
		id := p.SKU
		if id == "" {
			id = p.ID
		}
		price := fmt.Sprintf("%.2f %s", float64(p.BasePricePaise)/100.0, currency)
		link := baseURL + "/products/" + p.Slug
		rawImg := "/brand/ams3d-logo-light.jpg"
		if len(p.Images) > 0 && p.Images[0].URL != "" {
			rawImg = p.Images[0].URL
		}
		imgLink := rawImg
		if !strings.HasPrefix(rawImg, "http") {
			if !strings.HasPrefix(rawImg, "/") {
				rawImg = "/" + rawImg
			}
			imgLink = baseURL + rawImg
		}
		desc := p.ShortDescription
		if desc == "" {
			desc = p.Description
		}
		if desc == "" {
			desc = p.Name
		}
		catLabel := p.CategoryName
		if p.IsCultural {
			catLabel = "Cultural"
		}
		_ = cw.Write([]string{
			cleanCSV(id),
			cleanCSV(p.Name),
			cleanCSV(desc),
			"in stock",
			"new",
			price,
			cleanCSV(link),
			cleanCSV(imgLink),
			cleanCSV(cfg.Brand.BusinessName),
			"Home & Garden > Decor",
			cleanCSV(catLabel),
		})
	}
	cw.Flush()

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `inline; filename="ams3d-meta-catalog.csv"`)
	w.Header().Set("Cache-Control", "public, max-age=300")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(bytes.TrimRight(buf.Bytes(), "\n"))
}
