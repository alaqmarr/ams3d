package promotions_test

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"
	"testing"
	"time"

	"ams3d/internal/db"
	"ams3d/internal/promotions"

	_ "modernc.org/sqlite"
)

func setupTestDB(t *testing.T) *sql.DB {
	t.Helper()
	tmpDir, err := os.MkdirTemp("", "ams3d-promo-*")
	if err != nil {
		t.Fatalf("MkdirTemp failed: %v", err)
	}
	t.Setenv("DATABASE_PATH", filepath.Join(tmpDir, "test.db"))
	conn, err := db.GetDB()
	if err != nil {
		t.Fatalf("GetDB failed: %v", err)
	}
	t.Cleanup(func() {
		_ = conn.Close()
		_ = os.RemoveAll(tmpDir)
	})
	_, _ = conn.Exec(`DELETE FROM coupon_redemptions`)
	_, _ = conn.Exec(`DELETE FROM coupons`)
	_, _ = conn.Exec(`DELETE FROM orders`)
	return conn
}

func insertCoupon(t *testing.T, conn *sql.DB, id, code, dtype string, val int, maxDisc, minOrder, maxTotal, maxUser *int64, startsAt, endsAt *int64, firstOrder, culturalOnly bool) {
	t.Helper()
	now := time.Now().Unix()
	fOrd := 0
	if firstOrder {
		fOrd = 1
	}
	cOnly := 0
	if culturalOnly {
		cOnly = 1
	}
	_, err := conn.Exec(`
		INSERT INTO coupons (
			id, code, title, description, discount_type, discount_value,
			max_discount_paise, min_order_paise, starts_at, ends_at,
			max_total_uses, used_count, max_uses_per_user,
			first_order_only, cultural_only, applicable_category_ids_json, applicable_product_ids_json,
			auto_apply, show_in_checkout, active, created_at, updated_at
		) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, '[]', '[]', 0, 1, 1, ?, ?)
	`, id, code, code, dtype, val, maxDisc, intValueOrZero(minOrder), startsAt, endsAt, maxTotal, maxUser, fOrd, cOnly, now, now)
	if err != nil {
		t.Fatalf("insert coupon %s failed: %v", code, err)
	}
}

func int64Ptr(v int64) *int64 { return &v }
func intValueOrZero(p *int64) int64 {
	if p == nil {
		return 0
	}
	return *p
}

func TestCouponRulesEvaluationAndRedemption(t *testing.T) {
	conn := setupTestDB(t)
	now := time.Now().Unix()
	ctx := context.Background()

	// 1. First-N users + Percent with Max Cap + Per-User Limit
	insertCoupon(t, conn, "c1", "FIRST2", "percent", 20, int64Ptr(30000), int64Ptr(50000), int64Ptr(2), int64Ptr(1), nil, nil, false, false)

	cart := []promotions.CartEvalItem{
		{ProductID: "p1", CategoryID: "cat1", IsCultural: false, LineTotalPaise: 200000}, // ₹2,000
	}

	// Below min spend
	resMin := promotions.EvaluateCoupon(conn, "first2", "a@test.com", "+91 98765 00001", cart, 40000, 9900, now)
	if resMin.Valid {
		t.Fatalf("expected failure below minimum order spend")
	}

	// Valid eval -> 20% of 200000 = 40000, capped at 30000
	resOK := promotions.EvaluateCoupon(conn, " first2 ", "A@Test.Com", "+91 98765 00001", cart, 200000, 9900, now)
	if !resOK.Valid || resOK.DiscountPaise != 30000 {
		t.Fatalf("expected discount 30000, got valid=%v disc=%d msg=%s", resOK.Valid, resOK.DiscountPaise, resOK.Message)
	}

	// Insert dummy orders for redemptions FK
	for _, ord := range []struct{ id, num, em, ph string }{
		{"o1", "AMS-1", "a@test.com", "9876500001"},
		{"o2", "AMS-2", "b@test.com", "9876500002"},
		{"o3", "AMS-3", "c@test.com", "9876500003"},
	} {
		_, _ = conn.Exec(`INSERT INTO orders (id, order_number, customer_name, customer_email, customer_phone, address_line1, city, state, pincode, shipping_method_name, subtotal_paise, total_paise, created_at, updated_at) VALUES (?, ?, 'Test', ?, ?, 'Addr', 'BLR', 'KA', '560001', 'Std', 200000, 170000, ?, ?)`,
			ord.id, ord.num, ord.em, ord.ph, now, now)
	}

	// Claim #1 for user A
	tx1, _ := conn.Begin()
	if _, err := promotions.RedeemCouponTx(ctx, tx1, "FIRST2", "o1", "AMS-1", "A@test.com", "+91 98765 00001", cart, 200000, 0); err != nil {
		t.Fatalf("first claim failed: %v", err)
	}
	_ = tx1.Commit()

	// Duplicate claim by same phone in different format -> must fail per-user limit
	resDupPhone := promotions.EvaluateCoupon(conn, "FIRST2", "other@test.com", "09876500001", cart, 200000, 0, now)
	if resDupPhone.Valid {
		t.Fatalf("expected per-user limit block on matching normalized phone")
	}

	// Claim #2 for user B -> succeeds
	tx2, _ := conn.Begin()
	if _, err := promotions.RedeemCouponTx(ctx, tx2, "FIRST2", "o2", "AMS-2", "b@test.com", "9876500002", cart, 200000, 0); err != nil {
		t.Fatalf("second claim failed: %v", err)
	}
	_ = tx2.Commit()

	// Claim #3 for user C -> must fail global First-2 cap
	tx3, _ := conn.Begin()
	if _, err := promotions.RedeemCouponTx(ctx, tx3, "FIRST2", "o3", "AMS-3", "c@test.com", "9876500003", cart, 200000, 0); err == nil {
		t.Fatalf("expected global cap failure on 3rd user claim")
	}
	_ = tx3.Rollback()

	// 2. Time-window check (expired)
	insertCoupon(t, conn, "c2", "EXPIRED", "fixed", 10000, nil, nil, nil, nil, int64Ptr(now-7200), int64Ptr(now-60), false, false)
	if r := promotions.EvaluateCoupon(conn, "EXPIRED", "c@test.com", "9876500003", cart, 100000, 0, now); r.Valid {
		t.Fatalf("expected expired coupon to be rejected")
	}

	// 3. First-order-only check
	insertCoupon(t, conn, "c3", "WELCOME", "fixed", 15000, nil, nil, nil, nil, nil, nil, true, false)
	if r := promotions.EvaluateCoupon(conn, "WELCOME", "a@test.com", "", cart, 100000, 0, now); r.Valid {
		t.Fatalf("expected returning customer to fail first-order-only check")
	}
	if r := promotions.EvaluateCoupon(conn, "WELCOME", "brandnew@test.com", "9999988888", cart, 100000, 0, now); !r.Valid || r.DiscountPaise != 15000 {
		t.Fatalf("expected new customer to receive 15000 discount, got %+v", r)
	}

	// 4. Cultural-only & Free Shipping check
	insertCoupon(t, conn, "c4", "CULTURALSHIP", "free_shipping", 0, nil, nil, nil, nil, nil, nil, false, true)
	if r := promotions.EvaluateCoupon(conn, "CULTURALSHIP", "brandnew@test.com", "", cart, 100000, 12000, now); r.Valid {
		t.Fatalf("expected non-cultural cart to reject cultural-only coupon")
	}
	cultCart := []promotions.CartEvalItem{
		{ProductID: "p2", CategoryID: "cat2", IsCultural: true, LineTotalPaise: 99900},
	}
	if r := promotions.EvaluateCoupon(conn, "CULTURALSHIP", "brandnew@test.com", "", cultCart, 99900, 12000, now); !r.Valid || r.ShippingDiscountPaise != 12000 {
		t.Fatalf("expected cultural cart free shipping waiver of 12000, got %+v", r)
	}
}
