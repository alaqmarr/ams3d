package route

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/promotions"
)

func hasCustomVal(val any) (string, bool) {
	if val == nil {
		return "", false
	}
	switch v := val.(type) {
	case bool:
		if !v {
			return "", false
		}
		return "true", true
	case string:
		t := strings.TrimSpace(v)
		return t, t != ""
	default:
		s := strings.TrimSpace(fmt.Sprint(v))
		return s, s != ""
	}
}

func GET(w http.ResponseWriter, r *http.Request) {
	coupons, err := promotions.GetPublicCheckoutCoupons(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"coupons": coupons})
}

func POST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code              string `json:"code"`
		CustomerEmail     string `json:"customerEmail"`
		CustomerPhone     string `json:"customerPhone"`
		SubtotalPaise     int    `json:"subtotalPaise"`
		ShippingCostPaise int    `json:"shippingCostPaise"`
		Items             []struct {
			ProductID      string         `json:"productId"`
			VariantID      *string        `json:"variantId"`
			ColorID        *string        `json:"colorId"`
			Quantity       int            `json:"quantity"`
			Customizations map[string]any `json:"customizations"`
		} `json:"items"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	evalItems := make([]promotions.CartEvalItem, 0, len(body.Items))
	computedSubtotal := 0
	for _, it := range body.Items {
		if it.ProductID == "" || it.Quantity < 1 {
			continue
		}
		p, err := catalog.GetProductByID(it.ProductID)
		if err != nil || p == nil || !p.Active {
			continue
		}
		unit := p.BasePricePaise
		if it.VariantID != nil && *it.VariantID != "" {
			for _, v := range p.Variants {
				if v.ID == *it.VariantID {
					unit += v.PriceDeltaPaise
					break
				}
			}
		} else if len(p.Variants) > 0 {
			unit += p.Variants[0].PriceDeltaPaise
		}
		if it.ColorID != nil && *it.ColorID != "" {
			for _, c := range p.Colors {
				if c.ID == *it.ColorID {
					unit += c.SurchargePaise
					break
				}
			}
		}
		if it.Customizations != nil {
			for _, opt := range p.CustomOptions {
				strVal, ok := hasCustomVal(it.Customizations[opt.FieldKey])
				if ok {
					unit += opt.PriceDeltaPaise
					for _, ch := range opt.Choices {
						if (ch.Value == strVal || ch.Label == strVal) && ch.PriceDeltaPaise != nil {
							unit += *ch.PriceDeltaPaise
							break
						}
					}
				}
			}
		}
		if unit < 0 {
			unit = 0
		}
		lineTotal := unit * it.Quantity
		computedSubtotal += lineTotal
		catID := ""
		if p.CategoryID != nil {
			catID = *p.CategoryID
		}
		evalItems = append(evalItems, promotions.CartEvalItem{
			ProductID:      p.ID,
			CategoryID:     catID,
			IsCultural:     p.IsCultural || p.CategorySlug == "cultural",
			LineTotalPaise: lineTotal,
		})
	}

	if len(evalItems) == 0 && body.SubtotalPaise > 0 {
		computedSubtotal = body.SubtotalPaise
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	res := promotions.EvaluateCoupon(
		conn,
		body.Code,
		body.CustomerEmail,
		body.CustomerPhone,
		evalItems,
		computedSubtotal,
		body.ShippingCostPaise,
		time.Now().Unix(),
	)

	status := http.StatusOK
	if !res.Valid {
		status = http.StatusBadRequest
	}
	httpx.WriteJSON(w, status, res)
}
