package route

import (
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/orders"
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

	statusFilter := r.URL.Query().Get("status")
	itemTotals := make(map[string]int)
	if rows, err := conn.Query(`SELECT order_id, COALESCE(SUM(quantity), 0) FROM order_items GROUP BY order_id`); err == nil {
		for rows.Next() {
			var oid string
			var qty int
			if rows.Scan(&oid, &qty) == nil {
				itemTotals[oid] = qty
			}
		}
		rows.Close()
	}

	type orderWithCount struct {
		orders.OrderRow
		ItemCount int `json:"itemCount"`
	}
	res := make([]orderWithCount, 0)
	if rows, err := conn.Query(`SELECT ` + orders.SelectOrderColumns + ` FROM orders ORDER BY created_at DESC`); err == nil {
		for rows.Next() {
			if o, err := orders.ScanOrder(rows); err == nil {
				if statusFilter != "" && statusFilter != "all" && o.Status != statusFilter {
					continue
				}
				res = append(res, orderWithCount{OrderRow: o, ItemCount: itemTotals[o.ID]})
			}
		}
		rows.Close()
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"orders": res})
}
