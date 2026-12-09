package route

import (
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/cache"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/orders"
	"ams3d/internal/storage"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	var productCount, categoryCount, colorCount, orderCount, activePrintCount, revenuePaise, inquiryCount, pincodeCount int
	_ = conn.QueryRow(`SELECT COUNT(*) FROM products`).Scan(&productCount)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM categories`).Scan(&categoryCount)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM filament_colors`).Scan(&colorCount)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM orders`).Scan(&orderCount)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM orders WHERE status IN ('new', 'design_review', 'printing', 'quality_check')`).Scan(&activePrintCount)
	_ = conn.QueryRow(`SELECT COALESCE(SUM(total_paise), 0) FROM orders WHERE status != 'cancelled'`).Scan(&revenuePaise)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM custom_inquiries WHERE status = 'new'`).Scan(&inquiryCount)
	_ = conn.QueryRow(`SELECT COUNT(*) FROM serviceable_pincodes`).Scan(&pincodeCount)

	recent := make([]orders.OrderRow, 0)
	if rows, err := conn.Query(`SELECT ` + orders.SelectOrderColumns + ` FROM orders ORDER BY created_at DESC LIMIT 6`); err == nil {
		for rows.Next() {
			if row, err := orders.ScanOrder(rows); err == nil {
				recent = append(recent, row)
			}
		}
		rows.Close()
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"stats": map[string]int{
			"productCount":     productCount,
			"categoryCount":    categoryCount,
			"colorCount":       colorCount,
			"orderCount":       orderCount,
			"activePrintCount": activePrintCount,
			"revenuePaise":     revenuePaise,
			"newInquiryCount":  inquiryCount,
			"pincodeCount":     pincodeCount,
		},
		"recentOrders": recent,
		"health": map[string]any{
			"sqlite": db.GetSqliteHealth(conn),
			"redis":  cache.GetRedisHealth(r.Context()),
			"r2":     storage.GetMaskedR2Status(),
		},
	})
}
