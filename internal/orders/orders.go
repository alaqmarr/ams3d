package orders

import (
	"database/sql"

	"ams3d/internal/db"
)

type OrderRow struct {
	ID                  string   `json:"id"`
	OrderNumber         string   `json:"orderNumber"`
	CustomerName        string   `json:"customerName"`
	CustomerEmail       string   `json:"customerEmail"`
	CustomerPhone       string   `json:"customerPhone"`
	AddressLine1        string   `json:"addressLine1"`
	AddressLine2        string   `json:"addressLine2"`
	Landmark            string   `json:"landmark"`
	City                string   `json:"city"`
	State               string   `json:"state"`
	Pincode             string   `json:"pincode"`
	Country             string   `json:"country"`
	Lat                 *float64 `json:"lat"`
	Lng                 *float64 `json:"lng"`
	FormattedMapAddress string   `json:"formattedMapAddress"`
	ShippingMethodID    *string  `json:"shippingMethodId"`
	ShippingMethodName  string   `json:"shippingMethodName"`
	ShippingCostPaise   int      `json:"shippingCostPaise"`
	CouponCode          string   `json:"couponCode"`
	DiscountPaise       int      `json:"discountPaise"`
	MicrositeID         string   `json:"micrositeId"`
	SourceHost          string   `json:"sourceHost"`
	SubtotalPaise       int      `json:"subtotalPaise"`
	TotalPaise          int      `json:"totalPaise"`
	PaymentMethod       string   `json:"paymentMethod"`
	PaymentStatus       string   `json:"paymentStatus"`
	Status              string   `json:"status"`
	TrackingNumber      string   `json:"trackingNumber"`
	TrackingUrl         string   `json:"trackingUrl"`
	CustomerNotes       string   `json:"customerNotes"`
	AdminNotes          string   `json:"adminNotes"`
	CreatedAt           string   `json:"createdAt"`
	UpdatedAt           string   `json:"updatedAt"`
}

const SelectOrderColumns = `
	id, order_number, customer_name, customer_email, customer_phone,
	address_line1, address_line2, landmark, city, state, pincode, country,
	lat, lng, formatted_map_address, shipping_method_id, shipping_method_name,
	shipping_cost_paise, coupon_code, discount_paise, microsite_id, source_host, subtotal_paise, total_paise, payment_method, payment_status,
	status, tracking_number, tracking_url, customer_notes, admin_notes,
	created_at, updated_at
`

func ScanOrder(scanner interface{ Scan(...any) error }) (OrderRow, error) {
	var o OrderRow
	var lat, lng sql.NullFloat64
	var shipID sql.NullString
	var cSec, uSec int64
	err := scanner.Scan(
		&o.ID, &o.OrderNumber, &o.CustomerName, &o.CustomerEmail, &o.CustomerPhone,
		&o.AddressLine1, &o.AddressLine2, &o.Landmark, &o.City, &o.State, &o.Pincode, &o.Country,
		&lat, &lng, &o.FormattedMapAddress, &shipID, &o.ShippingMethodName,
		&o.ShippingCostPaise, &o.CouponCode, &o.DiscountPaise, &o.MicrositeID, &o.SourceHost, &o.SubtotalPaise, &o.TotalPaise, &o.PaymentMethod, &o.PaymentStatus,
		&o.Status, &o.TrackingNumber, &o.TrackingUrl, &o.CustomerNotes, &o.AdminNotes,
		&cSec, &uSec,
	)
	if err != nil {
		return o, err
	}
	if lat.Valid {
		v := lat.Float64
		o.Lat = &v
	}
	if lng.Valid {
		v := lng.Float64
		o.Lng = &v
	}
	if shipID.Valid {
		s := shipID.String
		o.ShippingMethodID = &s
	}
	o.CreatedAt = db.UnixToISO(cSec)
	o.UpdatedAt = db.UnixToISO(uSec)
	return o, nil
}
