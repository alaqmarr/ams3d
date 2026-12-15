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
	posts, _, err := meta.ListPostsAndCampaigns(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"posts": posts})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Action            string `json:"action"`
		PostID            string `json:"postId"`
		ProductID         string `json:"productId"`
		ImageURL          string `json:"imageUrl"`
		MediaType         string `json:"mediaType"`
		Caption           string `json:"caption"`
		Hashtags          string `json:"hashtags"`
		AutoLinkProduct   *bool  `json:"autoLinkProduct"`
		AttachShoppingTag bool   `json:"attachShoppingTag"`
		Permalink         string `json:"permalink"`
		IgMediaID         string `json:"igMediaId"`
		IgAccountHandle   string `json:"igAccountHandle"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 256<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}

	switch body.Action {
	case "sync":
		synced, matched, err := meta.SyncInstagramMedia(r.Context())
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok": true, "syncedCount": synced, "autoMatchedCount": matched, "posts": posts,
		})

	case "publish":
		if strings.TrimSpace(body.ImageURL) == "" || strings.TrimSpace(body.Caption) == "" {
			httpx.WriteError(w, http.StatusBadRequest, "Please provide a valid media URL and caption.")
			return
		}
		res, err := meta.PublishInstagramPost(r.Context(), body.ProductID, body.ImageURL, body.MediaType, body.Caption, body.Hashtags, body.AutoLinkProduct, body.AttachShoppingTag)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		res["posts"] = posts
		httpx.WriteJSON(w, http.StatusOK, res)

	case "link":
		if strings.TrimSpace(body.ProductID) == "" || len(strings.TrimSpace(body.Permalink)) < 4 {
			httpx.WriteError(w, http.StatusBadRequest, "Select a product and enter a valid Instagram post URL.")
			return
		}
		normURL, err := meta.LinkInstagramPost(r.Context(), body.ProductID, body.Permalink, body.IgMediaID, body.ImageURL, body.Caption, body.IgAccountHandle, body.MediaType)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok": true, "productId": body.ProductID, "permalink": normURL, "posts": posts,
		})

	case "create_manual":
		id, err := meta.CreateManualShowcasePost(r.Context(), body.ProductID, body.Permalink, body.ImageURL, body.MediaType, body.Caption, body.Hashtags, body.IgAccountHandle)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok": true, "id": id, "posts": posts,
		})

	case "unlink":
		if err := meta.UnlinkInstagramPost(r.Context(), body.PostID, body.ProductID); err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "posts": posts})

	case "delete":
		if err := meta.DeletePost(r.Context(), body.PostID); err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		posts, _, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "posts": posts})

	default:
		httpx.WriteError(w, http.StatusBadRequest, "Unknown action")
	}
}
