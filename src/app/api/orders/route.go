package route

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"ams3d/internal/analytics"
	"ams3d/internal/catalog"
	"ams3d/internal/crypto"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/meta"
	"ams3d/internal/pincode"
	"ams3d/internal/promotions"
	"ams3d/internal/settings"

	"github.com/google/uuid"
)

type orderItemReq struct {
	ProductID      string         `json:"productId"`
	VariantID      *string        `json:"variantId"`
	ColorID        *string        `json:"colorId"`
	Quantity       int            `json:"quantity"`
	Customizations map[string]any `json:"customizations"`
}

type createOrderReq struct {
	CustomerName        string         `json:"customerName"`
	CustomerEmail       string         `json:"customerEmail"`
	CustomerPhone       string         `json:"customerPhone"`
	AddressLine1        string         `json:"addressLine1"`
	AddressLine2        string         `json:"addressLine2"`
	Landmark            string         `json:"landmark"`
	City                string         `json:"city"`
	State               string         `json:"state"`
	Pincode             string         `json:"pincode"`
	Country             string         `json:"country"`
	Lat                 *float64       `json:"lat"`
	Lng                 *float64       `json:"lng"`
	FormattedMapAddress string         `json:"formattedMapAddress"`
	ShippingMethodID    string         `json:"shippingMethodId"`
	PaymentMethod       string         `json:"paymentMethod"`
	CouponCode          string         `json:"couponCode"`
	MicrositeID         string         `json:"micrositeId"`
	SourceHost          string         `json:"sourceHost"`
	CustomerNotes       string         `json:"customerNotes"`
	Items               []orderItemReq `json:"items"`
}

func generateOrderNumber() string {
	return fmt.Sprintf("AMS-%d-%s", time.Now().Year(), strings.ToUpper(crypto.RandomHex(3)))
}

func hasCustomizationValue(val any) (string, bool) {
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

func POST(w http.ResponseWriter, r *http.Request) {
	var input createOrderReq
	if err := httpx.DecodeJSON(w, r, &input, 1<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	input.CustomerName = strings.TrimSpace(input.CustomerName)
	input.CustomerEmail = strings.TrimSpace(input.CustomerEmail)
	input.CustomerPhone = strings.TrimSpace(input.CustomerPhone)
	input.AddressLine1 = strings.TrimSpace(input.AddressLine1)
	input.AddressLine2 = strings.TrimSpace(input.AddressLine2)
	input.Landmark = strings.TrimSpace(input.Landmark)
	input.City = strings.TrimSpace(input.City)
	input.State = strings.TrimSpace(input.State)
	input.Pincode = strings.TrimSpace(input.Pincode)
	input.Country = strings.TrimSpace(input.Country)
	if input.Country == "" {
		input.Country = "India"
	}
	input.FormattedMapAddress = strings.TrimSpace(input.FormattedMapAddress)
	input.CustomerNotes = strings.TrimSpace(input.CustomerNotes)
	if input.PaymentMethod == "" {
		input.PaymentMethod = "cod"
	}

	if len(input.CustomerName) < 2 || len(input.CustomerPhone) < 7 || len(input.Pincode) < 4 || input.ShippingMethodID == "" || len(input.Items) == 0 || len(input.Items) > 40 {
		httpx.WriteError(w, http.StatusBadRequest, "Please verify all customer and address fields.")
		return
	}
	if _, err := mail.ParseAddress(input.CustomerEmail); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Please verify all customer and address fields.")
		return
	}
	if input.PaymentMethod != "cod" && input.PaymentMethod != "upi_manual" {
		httpx.WriteError(w, http.StatusBadRequest, "Please verify all customer and address fields.")
		return
	}

	type resolvedItem struct {
		productID          string
		categoryID         string
		isCultural         bool
		productName        string
		variantID          sql.NullString
		variantName        string
		colorID            sql.NullString
		colorName          string
		colorHex           string
		quantity           int
		unitPricePaise     int
		lineTotalPaise     int
		customizationsJson string
	}

	resolved := make([]resolvedItem, 0, len(input.Items))
	subtotalPaise := 0

	for _, item := range input.Items {
		if item.ProductID == "" || item.Quantity < 1 || item.Quantity > 200 {
			httpx.WriteError(w, http.StatusBadRequest, "Please verify all customer and address fields.")
			return
		}
		product, err := catalog.GetProductByID(item.ProductID)
		if err != nil || product == nil || !product.Active {
			httpx.WriteError(w, http.StatusBadRequest, "One or more selected products are no longer available.")
			return
		}

		unitPrice := product.BasePricePaise
		var variantID sql.NullString
		variantName := ""
		if item.VariantID != nil && *item.VariantID != "" {
			var matched *catalog.HydratedVariant
			for i := range product.Variants {
				if product.Variants[i].ID == *item.VariantID {
					matched = &product.Variants[i]
					break
				}
			}
			if matched == nil {
				httpx.WriteError(w, http.StatusBadRequest, fmt.Sprintf("Invalid variant selected for %s.", product.Name))
				return
			}
			variantID = sql.NullString{String: matched.ID, Valid: true}
			variantName = matched.Name
			unitPrice += matched.PriceDeltaPaise
		} else if len(product.Variants) > 0 {
			v0 := product.Variants[0]
			variantID = sql.NullString{String: v0.ID, Valid: true}
			variantName = v0.Name
			unitPrice += v0.PriceDeltaPaise
		}

		var colorID sql.NullString
		colorName := ""
		colorHex := ""
		if item.ColorID != nil && *item.ColorID != "" {
			for _, c := range product.Colors {
				if c.ID == *item.ColorID {
					colorID = sql.NullString{String: c.ID, Valid: true}
					colorName = c.Name
					colorHex = c.Hex
					unitPrice += c.SurchargePaise
					break
				}
			}
		}

		customVals := item.Customizations
		if customVals == nil {
			customVals = map[string]any{}
		}
		for _, opt := range product.CustomOptions {
			strVal, ok := hasCustomizationValue(customVals[opt.FieldKey])
			if opt.Required && !ok {
				httpx.WriteError(w, http.StatusBadRequest, fmt.Sprintf(`Required customization "%s" is missing for %s.`, opt.Label, product.Name))
				return
			}
			if ok {
				unitPrice += opt.PriceDeltaPaise
				for _, ch := range opt.Choices {
					if (ch.Value == strVal || ch.Label == strVal) && ch.PriceDeltaPaise != nil {
						unitPrice += *ch.PriceDeltaPaise
						break
					}
				}
			}
		}

		if unitPrice < 0 {
			unitPrice = 0
		}
		lineTotal := unitPrice * item.Quantity
		subtotalPaise += lineTotal
		cBytes, _ := json.Marshal(customVals)

		catID := ""
		if product.CategoryID != nil {
			catID = *product.CategoryID
		}
		resolved = append(resolved, resolvedItem{
			productID:          product.ID,
			categoryID:         catID,
			isCultural:         product.IsCultural || product.CategorySlug == "cultural",
			productName:        product.Name,
			variantID:          variantID,
			variantName:        variantName,
			colorID:            colorID,
			colorName:          colorName,
			colorHex:           colorHex,
			quantity:           item.Quantity,
			unitPricePaise:     unitPrice,
			lineTotalPaise:     lineTotal,
			customizationsJson: string(cBytes),
		})
	}

	pinResult, err := pincode.Validate(r.Context(), input.Pincode, subtotalPaise)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if !pinResult.Serviceable {
		httpx.WriteError(w, http.StatusBadRequest, pinResult.Message)
		return
	}

	var selectedMethod *pincode.ShippingRateOption
	for i := range pinResult.ShippingMethods {
		if pinResult.ShippingMethods[i].ID == input.ShippingMethodID {
			selectedMethod = &pinResult.ShippingMethods[i]
			break
		}
	}
	if selectedMethod == nil {
		httpx.WriteError(w, http.StatusBadRequest, "Selected shipping method is not available for this PIN code.")
		return
	}
	if !selectedMethod.IsPickup && len(input.AddressLine1) < 4 {
		httpx.WriteError(w, http.StatusBadRequest, "Delivery street address is required for courier shipping.")
		return
	}

	siteCfg, _ := settings.GetSiteConfig(r.Context())
	if input.PaymentMethod == "cod" && (!siteCfg.Shipping.AllowCod || !pinResult.CodAvailable) {
		httpx.WriteError(w, http.StatusBadRequest, "Cash on Delivery is unavailable for this PIN code.")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	shippingCost := selectedMethod.CostPaise

	tx, err := conn.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer func() { _ = tx.Rollback() }()

	orderID := uuid.NewString()
	orderNumber := generateOrderNumber()
	now := time.Now().Unix()

	appliedCouponCode := ""
	totalDiscountPaise := 0
	itemDiscountPaise := 0
	shipDiscountPaise := 0
	if cleanCoupon := promotions.NormalizeCode(input.CouponCode); cleanCoupon != "" {
		evalItems := make([]promotions.CartEvalItem, 0, len(resolved))
		for _, rItem := range resolved {
			evalItems = append(evalItems, promotions.CartEvalItem{
				ProductID:      rItem.productID,
				CategoryID:     rItem.categoryID,
				IsCultural:     rItem.isCultural,
				LineTotalPaise: rItem.lineTotalPaise,
			})
		}
		evalRes, cerr := promotions.RedeemCouponTx(
			r.Context(), tx, cleanCoupon, orderID, orderNumber,
			input.CustomerEmail, input.CustomerPhone, evalItems, subtotalPaise, shippingCost,
		)
		if cerr != nil {
			httpx.WriteError(w, http.StatusBadRequest, cerr.Error())
			return
		}
		if evalRes.Coupon != nil {
			appliedCouponCode = evalRes.Coupon.Code
		}
		itemDiscountPaise = evalRes.DiscountPaise
		shipDiscountPaise = evalRes.ShippingDiscountPaise
		totalDiscountPaise = evalRes.TotalSavingsPaise
	}

	netSubtotal := max(0, subtotalPaise-itemDiscountPaise)
	netShipping := max(0, shippingCost-shipDiscountPaise)
	totalPaise := netSubtotal + netShipping

	addr1 := input.AddressLine1
	if selectedMethod.IsPickup {
		addr1 = siteCfg.Contact.AddressLine + " (Studio Pickup)"
	}
	city := input.City
	if city == "" {
		city = pinResult.City
	}
	if city == "" {
		city = siteCfg.Contact.City
	}
	state := input.State
	if state == "" {
		state = pinResult.State
	}
	if state == "" {
		state = siteCfg.Contact.State
	}

	sourceHost := strings.TrimSpace(input.SourceHost)
	if sourceHost == "" {
		sourceHost = strings.TrimSpace(r.Header.Get("x-ams3d-host"))
	}
	if sourceHost == "" {
		sourceHost = strings.TrimSpace(r.Header.Get("X-Forwarded-Host"))
	}
	if sourceHost == "" {
		sourceHost = r.Host
	}
	micrositeID := strings.TrimSpace(input.MicrositeID)
	if micrositeID == "" {
		micrositeID = strings.TrimSpace(r.Header.Get("x-ams3d-microsite-id"))
	}

	_, err = tx.Exec(`
		INSERT INTO orders (
			id, order_number, customer_name, customer_email, customer_phone,
			address_line1, address_line2, landmark, city, state, pincode, country,
			lat, lng, formatted_map_address,
			shipping_method_id, shipping_method_name, shipping_cost_paise,
			coupon_code, discount_paise, microsite_id, source_host,
			subtotal_paise, total_paise, payment_method, payment_status, status,
			customer_notes, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'new', ?, ?, ?)
	`,
		orderID, orderNumber, input.CustomerName, input.CustomerEmail, input.CustomerPhone,
		addr1, input.AddressLine2, input.Landmark, city, state, input.Pincode, input.Country,
		input.Lat, input.Lng, input.FormattedMapAddress,
		selectedMethod.ID, selectedMethod.Name, shippingCost,
		appliedCouponCode, totalDiscountPaise, micrositeID, sourceHost,
		subtotalPaise, totalPaise, input.PaymentMethod, input.CustomerNotes, now, now,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	for _, it := range resolved {
		_, err = tx.Exec(`
			INSERT INTO order_items (
				id, order_id, product_id, product_name, variant_id, variant_name,
				color_id, color_name, color_hex, quantity, unit_price_paise, line_total_paise, customizations_json
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`,
			uuid.NewString(), orderID, it.productID, it.productName, it.variantID, it.variantName,
			it.colorID, it.colorName, it.colorHex, it.quantity, it.unitPricePaise, it.lineTotalPaise, it.customizationsJson,
		)
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
	}

	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	productIDs := make([]string, 0, len(resolved))
	numItems := 0
	for _, it := range resolved {
		productIDs = append(productIDs, it.productID)
		numItems += it.quantity
	}
	clientIP := httpx.ClientIP(r)
	userAgent := r.Header.Get("User-Agent")
	sourceURL := strings.TrimRight(siteCfg.Seo.SiteUrl, "/")
	if sourceURL == "" {
		sourceURL = "https://ams4printing.com"
	}
	sourceURL += "/checkout"

	firstProdID := ""
	if len(productIDs) > 0 {
		firstProdID = productIDs[0]
	}
	_ = analytics.RecordEvent(r.Context(), analytics.EventInput{
		EventType:    "purchase",
		Host:         sourceHost,
		MicrositeID:  micrositeID,
		Path:         "/checkout",
		ProductID:    firstProdID,
		OrderID:      orderID,
		RevenuePaise: totalPaise,
		ClientIP:     clientIP,
		UserAgent:    userAgent,
	})

	go func() {
		cctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		meta.SendPurchaseCapiEvent(cctx, orderNumber, sourceURL, input.CustomerEmail, input.CustomerPhone, city, state, input.Pincode, clientIP, userAgent, float64(totalPaise)/100.0, productIDs, numItems)
	}()

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"ok":                 true,
		"orderNumber":        orderNumber,
		"orderId":            orderID,
		"subtotalPaise":      subtotalPaise,
		"shippingCostPaise":  shippingCost,
		"couponCode":         appliedCouponCode,
		"discountPaise":      totalDiscountPaise,
		"totalPaise":         totalPaise,
		"shippingMethodName": selectedMethod.Name,
	})
}
