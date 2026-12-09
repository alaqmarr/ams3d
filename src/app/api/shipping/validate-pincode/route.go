package route

import (
	"net/http"
	"strconv"
	"strings"

	"ams3d/internal/httpx"
	"ams3d/internal/pincode"
)

func GET(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	pin := q.Get("pincode")
	sub, _ := strconv.Atoi(q.Get("subtotalPaise"))
	res, err := pincode.Validate(r.Context(), pin, sub)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, res)
}

func POST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Pincode       string `json:"pincode"`
		SubtotalPaise *int   `json:"subtotalPaise"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}

	pin := strings.TrimSpace(body.Pincode)
	if len(pin) < 4 || len(pin) > 12 {
		httpx.WriteError(w, http.StatusBadRequest, "Enter a valid postal PIN code.")
		return
	}
	sub := 0
	if body.SubtotalPaise != nil {
		if *body.SubtotalPaise < 0 {
			httpx.WriteError(w, http.StatusBadRequest, "Enter a valid postal PIN code.")
			return
		}
		sub = *body.SubtotalPaise
	}

	res, err := pincode.Validate(r.Context(), pin, sub)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, res)
}
