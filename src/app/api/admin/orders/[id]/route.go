package route

import (
	"database/sql"
	"net/http"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/orders"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	row, err := orders.ScanOrder(conn.QueryRow(`SELECT `+orders.SelectOrderColumns+` FROM orders WHERE id = ?`, id))
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Order not found")
		return
	}

	items := make([]map[string]any, 0)
	if rows, err := conn.Query(`
		SELECT id, order_id, product_id, product_name, variant_id, variant_name, color_id, color_name, color_hex, quantity, unit_price_paise, line_total_paise, customizations_json
		FROM order_items WHERE order_id = ?
	`, id); err == nil {
		for rows.Next() {
			var iid, oid, pName, vName, cName, cHex, cJSON string
			var pid, vid, cid sql.NullString
			var qty, unitP, lineT int
			if rows.Scan(&iid, &oid, &pid, &pName, &vid, &vName, &cid, &cName, &cHex, &qty, &unitP, &lineT, &cJSON) == nil {
				var pidV, vidV, cidV any
				if pid.Valid {
					pidV = pid.String
				}
				if vid.Valid {
					vidV = vid.String
				}
				if cid.Valid {
					cidV = cid.String
				}
				items = append(items, map[string]any{
					"id": iid, "orderId": oid, "productId": pidV, "productName": pName,
					"variantId": vidV, "variantName": vName, "colorId": cidV,
					"colorName": cName, "colorHex": cHex, "quantity": qty,
					"unitPricePaise": unitP, "lineTotalPaise": lineT, "customizationsJson": cJSON,
				})
			}
		}
		rows.Close()
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"order": row, "items": items})
}

func PATCH(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Status         *string `json:"status"`
		PaymentStatus  *string `json:"paymentStatus"`
		TrackingNumber *string `json:"trackingNumber"`
		TrackingUrl    *string `json:"trackingUrl"`
		AdminNotes     *string `json:"adminNotes"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid order update")
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	var st, pst, tNum, tURL, aNotes string
	if err := conn.QueryRow(`SELECT status, payment_status, tracking_number, tracking_url, admin_notes FROM orders WHERE id = ?`, id).
		Scan(&st, &pst, &tNum, &tURL, &aNotes); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Order not found")
		return
	}

	if body.Status != nil {
		switch *body.Status {
		case "new", "design_review", "printing", "quality_check", "shipped", "delivered", "cancelled":
			st = *body.Status
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Invalid order update")
			return
		}
	}
	if body.PaymentStatus != nil {
		switch *body.PaymentStatus {
		case "pending", "paid", "refunded":
			pst = *body.PaymentStatus
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Invalid order update")
			return
		}
	}
	if body.TrackingNumber != nil {
		tNum = strings.TrimSpace(*body.TrackingNumber)
	}
	if body.TrackingUrl != nil {
		tURL = strings.TrimSpace(*body.TrackingUrl)
	}
	if body.AdminNotes != nil {
		aNotes = strings.TrimSpace(*body.AdminNotes)
	}

	_, err = conn.Exec(`UPDATE orders SET status = ?, payment_status = ?, tracking_number = ?, tracking_url = ?, admin_notes = ?, updated_at = ? WHERE id = ?`,
		st, pst, tNum, tURL, aNotes, time.Now().Unix(), id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_, _ = conn.Exec(`DELETE FROM orders WHERE id = ?`, id)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
