package route

import (
	"database/sql"
	"net/http"
	"strings"

	"ams3d/internal/db"
	"ams3d/internal/httpx"
)

func POST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		OrderNumber string `json:"orderNumber"`
		Contact     string `json:"contact"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	orderNum := strings.ToUpper(strings.TrimSpace(body.OrderNumber))
	contact := strings.TrimSpace(body.Contact)
	if len(orderNum) < 4 || len(contact) < 4 {
		httpx.WriteError(w, http.StatusBadRequest, "Enter both your Order Number and Email or Phone.")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	var id, dbNum, status, payMethod, payStatus, custName, custEmail, custPhone string
	var city, state, pin, shipName, couponCode, trackNum, trackURL string
	var shipCost, discountP, subTotal, total int
	var lat, lng sql.NullFloat64
	var createdSec, updatedSec int64

	err = conn.QueryRow(`
		SELECT id, order_number, status, payment_method, payment_status,
			customer_name, customer_email, customer_phone, city, state, pincode,
			shipping_method_name, shipping_cost_paise, coupon_code, discount_paise, subtotal_paise, total_paise,
			tracking_number, tracking_url, lat, lng, created_at, updated_at
		FROM orders WHERE order_number = ? LIMIT 1
	`, orderNum).Scan(
		&id, &dbNum, &status, &payMethod, &payStatus,
		&custName, &custEmail, &custPhone, &city, &state, &pin,
		&shipName, &shipCost, &couponCode, &discountP, &subTotal, &total,
		&trackNum, &trackURL, &lat, &lng, &createdSec, &updatedSec,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "No order found matching that Order Number.")
		return
	}

	contactNorm := strings.ToLower(strings.ReplaceAll(contact, " ", ""))
	phoneNorm := strings.ToLower(strings.ReplaceAll(custPhone, " ", ""))
	emailNorm := strings.ToLower(custEmail)

	tail6 := contactNorm
	if len(tail6) > 6 {
		tail6 = tail6[len(tail6)-6:]
	}
	if emailNorm != contactNorm && !strings.HasSuffix(phoneNorm, tail6) && phoneNorm != contactNorm {
		httpx.WriteError(w, http.StatusForbidden, "Contact details do not match this order.")
		return
	}

	rows, err := conn.Query(`
		SELECT id, product_name, variant_name, color_name, color_hex, quantity, unit_price_paise, line_total_paise, customizations_json
		FROM order_items WHERE order_id = ?
	`, id)
	items := make([]map[string]any, 0)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var iid, pName, vName, cName, cHex, cJSON string
			var qty, unitP, lineT int
			if err := rows.Scan(&iid, &pName, &vName, &cName, &cHex, &qty, &unitP, &lineT, &cJSON); err == nil {
				items = append(items, map[string]any{
					"id":                 iid,
					"productName":        pName,
					"variantName":        vName,
					"colorName":          cName,
					"colorHex":           cHex,
					"quantity":           qty,
					"unitPricePaise":     unitP,
					"lineTotalPaise":     lineT,
					"customizationsJson": cJSON,
				})
			}
		}
	}

	var latPtr, lngPtr *float64
	if lat.Valid {
		v := lat.Float64
		latPtr = &v
	}
	if lng.Valid {
		v := lng.Float64
		lngPtr = &v
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"order": map[string]any{
			"orderNumber":        dbNum,
			"status":             status,
			"paymentMethod":      payMethod,
			"paymentStatus":      payStatus,
			"customerName":       custName,
			"city":               city,
			"state":              state,
			"pincode":            pin,
			"shippingMethodName": shipName,
			"shippingCostPaise":  shipCost,
			"couponCode":         couponCode,
			"discountPaise":      discountP,
			"subtotalPaise":      subTotal,
			"totalPaise":         total,
			"trackingNumber":     trackNum,
			"trackingUrl":        trackURL,
			"lat":                latPtr,
			"lng":                lngPtr,
			"createdAt":          db.UnixToISO(createdSec),
			"updatedAt":          db.UnixToISO(updatedSec),
		},
		"items": items,
	})
}
