package route

import (
	"net/http"

	"ams3d/internal/catalog"
	"ams3d/internal/httpx"
)

func GET(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	category := q.Get("category")
	featured := q.Get("featured") == "true"

	items, err := catalog.GetActiveProducts(r.Context(), featured, category, false)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"products": items})
}
