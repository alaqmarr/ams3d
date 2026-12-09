package route

import (
	"net/http"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/meta"
)

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	pushed, handles, err := meta.SyncProductsToCatalog(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"ok":          true,
		"pushedCount": pushed,
		"handles":     handles,
	})
}
