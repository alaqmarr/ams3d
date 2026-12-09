package route

import (
	"net/http"

	"ams3d/internal/catalog"
	"ams3d/internal/httpx"
)

func GET(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	product, err := catalog.GetProductBySlug(r.Context(), slug)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if product == nil {
		httpx.WriteError(w, http.StatusNotFound, "Product not found")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"product": product})
}
