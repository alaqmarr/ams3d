package route

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/catalog"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/promotions"
	"ams3d/internal/storage"
)

func execInIDs(conn *sql.DB, prefix string, ids []string, extra ...any) error {
	placeholders := strings.Repeat("?,", len(ids))
	placeholders = strings.TrimSuffix(placeholders, ",")
	args := make([]any, 0, len(extra)+len(ids))
	args = append(args, extra...)
	for _, id := range ids {
		args = append(args, id)
	}
	_, err := conn.Exec(fmt.Sprintf(prefix, placeholders), args...)
	return err
}

func asBool(data map[string]any, key string) bool {
	v, ok := data[key]
	if !ok || v == nil {
		return false
	}
	b, ok := v.(bool)
	return ok && b
}

func asString(data map[string]any, key string) string {
	v, ok := data[key]
	if !ok || v == nil {
		return ""
	}
	s, ok := v.(string)
	if ok {
		return s
	}
	return fmt.Sprint(v)
}

func asFloat(data map[string]any, key string, fallback float64) float64 {
	v, ok := data[key]
	if !ok || v == nil {
		return fallback
	}
	switch n := v.(type) {
	case float64:
		return n
	case int:
		return float64(n)
	case json.Number:
		if f, err := n.Float64(); err == nil {
			return f
		}
	}
	return fallback
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	var body struct {
		Entity string         `json:"entity"`
		IDs    []string       `json:"ids"`
		Action string         `json:"action"`
		Data   map[string]any `json:"data"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}
	body.Action = strings.TrimSpace(body.Action)
	if len(body.IDs) == 0 || len(body.IDs) > 500 || body.Action == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Select at least one row and choose a valid action.")
		return
	}
	if body.Data == nil {
		body.Data = map[string]any{}
	}

	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	now := time.Now().Unix()

	switch body.Entity {
	case "products":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM products WHERE id IN (%s)`, body.IDs)
		case "set_category":
			var catID any = nil
			if c := strings.TrimSpace(asString(body.Data, "categoryId")); c != "" {
				catID = c
			}
			err = execInIDs(conn, `UPDATE products SET category_id = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, catID, now)
		case "set_active":
			err = execInIDs(conn, `UPDATE products SET active = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")), now)
		case "set_cultural":
			err = execInIDs(conn, `UPDATE products SET is_cultural = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "isCultural")), now)
		case "set_cultural_tradition":
			trad := strings.TrimSpace(asString(body.Data, "culturalTradition"))
			err = execInIDs(conn, `UPDATE products SET cultural_tradition = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, trad, now)
		case "set_featured":
			err = execInIDs(conn, `UPDATE products SET featured = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "featured")), now)
		case "set_3d_preview":
			err = execInIDs(conn, `UPDATE products SET show_3d_preview = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "show3dPreview")), now)
		case "set_lead_time":
			days := int(math.Round(asFloat(body.Data, "leadTimeDays", 3)))
			if days < 1 {
				days = 3
			}
			if days > 60 {
				days = 60
			}
			err = execInIDs(conn, `UPDATE products SET lead_time_days = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, days, now)
		case "adjust_price":
			mode := asString(body.Data, "mode")
			if mode == "" {
				mode = "percent"
			}
			val := asFloat(body.Data, "value", 0)
			placeholders := strings.TrimSuffix(strings.Repeat("?,", len(body.IDs)), ",")
			args := make([]any, 0, len(body.IDs))
			for _, id := range body.IDs {
				args = append(args, id)
			}
			rows, qerr := conn.Query(`SELECT id, base_price_paise FROM products WHERE id IN (`+placeholders+`)`, args...)
			if qerr != nil {
				httpx.WriteError(w, http.StatusInternalServerError, qerr.Error())
				return
			}
			type pair struct {
				id    string
				price int
			}
			var targets []pair
			for rows.Next() {
				var p pair
				if rows.Scan(&p.id, &p.price) == nil {
					targets = append(targets, p)
				}
			}
			rows.Close()

			tx, terr := conn.Begin()
			if terr != nil {
				httpx.WriteError(w, http.StatusInternalServerError, terr.Error())
				return
			}
			for _, row := range targets {
				nextPrice := row.price
				switch mode {
				case "percent":
					nextPrice = int(math.Round(float64(row.price) * (1.0 + val/100.0)))
				case "delta_paise":
					nextPrice = row.price + int(math.Round(val))
				case "set_paise":
					nextPrice = int(math.Round(val))
				}
				if nextPrice < 0 {
					nextPrice = 0
				}
				_, _ = tx.Exec(`UPDATE products SET base_price_paise = ?, updated_at = ? WHERE id = ?`, nextPrice, now, row.id)
			}
			err = tx.Commit()
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported product action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "categories":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM categories WHERE id IN (%s)`, body.IDs)
		case "set_active":
			err = execInIDs(conn, `UPDATE categories SET active = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")))
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported category action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "colors":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM filament_colors WHERE id IN (%s)`, body.IDs)
		case "set_in_stock":
			err = execInIDs(conn, `UPDATE filament_colors SET in_stock = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "inStock")))
		case "set_material":
			mat := strings.TrimSpace(asString(body.Data, "materialType"))
			if mat == "" {
				httpx.WriteError(w, http.StatusBadRequest, "Material name required")
				return
			}
			err = execInIDs(conn, `UPDATE filament_colors SET material_type = ? WHERE id IN (%s)`, body.IDs, mat)
		case "set_finish":
			fin := asString(body.Data, "finish")
			switch fin {
			case "matte", "silk", "glossy", "metallic":
			default:
				httpx.WriteError(w, http.StatusBadRequest, "Invalid finish")
				return
			}
			err = execInIDs(conn, `UPDATE filament_colors SET finish = ? WHERE id IN (%s)`, body.IDs, fin)
		case "set_surcharge":
			sur := max(0, int(math.Round(asFloat(body.Data, "surchargePaise", 0))))
			err = execInIDs(conn, `UPDATE filament_colors SET surcharge_paise = ? WHERE id IN (%s)`, body.IDs, sur)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported color action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "orders":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM orders WHERE id IN (%s)`, body.IDs)
		case "set_status":
			st := asString(body.Data, "status")
			switch st {
			case "new", "design_review", "printing", "quality_check", "shipped", "delivered", "cancelled":
			default:
				httpx.WriteError(w, http.StatusBadRequest, "Invalid order status")
				return
			}
			err = execInIDs(conn, `UPDATE orders SET status = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, st, now)
		case "set_payment_status":
			pst := asString(body.Data, "paymentStatus")
			switch pst {
			case "pending", "paid", "refunded":
			default:
				httpx.WriteError(w, http.StatusBadRequest, "Invalid payment status")
				return
			}
			err = execInIDs(conn, `UPDATE orders SET payment_status = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, pst, now)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported order action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "inquiries":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM custom_inquiries WHERE id IN (%s)`, body.IDs)
		case "set_status":
			st := asString(body.Data, "status")
			switch st {
			case "new", "quoted", "accepted", "archived":
			default:
				httpx.WriteError(w, http.StatusBadRequest, "Invalid inquiry status")
				return
			}
			err = execInIDs(conn, `UPDATE custom_inquiries SET status = ? WHERE id IN (%s)`, body.IDs, st)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported inquiry action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "shipping_methods":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM shipping_methods WHERE id IN (%s)`, body.IDs)
		case "set_active":
			err = execInIDs(conn, `UPDATE shipping_methods SET active = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")))
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported shipping action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "pincodes":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM serviceable_pincodes WHERE id IN (%s)`, body.IDs)
		case "set_active":
			err = execInIDs(conn, `UPDATE serviceable_pincodes SET active = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")))
		case "set_cod":
			err = execInIDs(conn, `UPDATE serviceable_pincodes SET cod_available = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "codAvailable")))
		case "set_zone":
			zone := strings.TrimSpace(asString(body.Data, "zone"))
			if zone == "" {
				httpx.WriteError(w, http.StatusBadRequest, "Zone is required")
				return
			}
			err = execInIDs(conn, `UPDATE serviceable_pincodes SET zone = ? WHERE id IN (%s)`, body.IDs, zone)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported pincode action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		catalog.InvalidateCatalogCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "media":
		if body.Action != "delete" {
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported media action")
			return
		}
		removed := 0
		for _, id := range body.IDs {
			if ok, _ := storage.DeleteAsset(id); ok {
				removed++
			}
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": removed})

	case "banners":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM announcement_banners WHERE id IN (%s)`, body.IDs)
		case "set_active":
			err = execInIDs(conn, `UPDATE announcement_banners SET active = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")), now)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported banner action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		promotions.InvalidatePromoCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	case "coupons":
		switch body.Action {
		case "delete":
			err = execInIDs(conn, `DELETE FROM coupons WHERE id IN (%s)`, body.IDs)
		case "set_active":
			err = execInIDs(conn, `UPDATE coupons SET active = ?, updated_at = ? WHERE id IN (%s)`, body.IDs, db.BoolToInt(asBool(body.Data, "active")), now)
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Unsupported coupon action")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		promotions.InvalidatePromoCaches(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "affected": len(body.IDs)})

	default:
		httpx.WriteError(w, http.StatusBadRequest, "Unknown entity")
	}
}
