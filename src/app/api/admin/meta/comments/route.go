package route

import (
	"net/http"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/meta"
)

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	mediaID := strings.TrimSpace(r.URL.Query().Get("mediaId"))
	if mediaID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "mediaId query parameter is required.")
		return
	}
	comments, err := meta.GetMediaComments(r.Context(), mediaID)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"comments": comments})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		CommentID string `json:"commentId"`
		Message   string `json:"message"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil || strings.TrimSpace(body.CommentID) == "" || strings.TrimSpace(body.Message) == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Comment ID and reply message are required.")
		return
	}
	res, err := meta.ReplyToComment(r.Context(), body.CommentID, body.Message)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	idStr, _ := res["id"].(string)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "id": idStr})
}
