package route

import (
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/microsites"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	ms, err := microsites.GetByID(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ms == nil {
		httpx.WriteError(w, http.StatusNotFound, "Hero page not found")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"microsite": ms})
}

func PUT(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	var in microsites.UpsertInput
	if err := httpx.DecodeJSON(w, r, &in, 512<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	updated, err := microsites.Update(r.Context(), id, in)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"ok":        true,
		"microsite": updated,
	})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	if err := microsites.Delete(r.Context(), id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
