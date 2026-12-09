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
	_, campaigns, err := meta.ListPostsAndCampaigns(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"campaigns": campaigns})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	var body struct {
		Action             string  `json:"action"`
		ID                 string  `json:"id"`
		Name               string  `json:"name"`
		Objective          string  `json:"objective"`
		Status             string  `json:"status"`
		DailyBudgetRupees  float64 `json:"dailyBudgetRupees"`
		ProductID          string  `json:"productId"`
		TargetURL          string  `json:"targetUrl"`
		InstagramPermalink string  `json:"instagramPermalink"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Invalid JSON")
		return
	}

	switch body.Action {
	case "sync":
		count, err := meta.SyncCampaigns(r.Context())
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		_, campaigns, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "syncedCount": count, "campaigns": campaigns})

	case "create":
		if len(strings.TrimSpace(body.Name)) < 2 {
			httpx.WriteError(w, http.StatusBadRequest, "Please provide a valid campaign name and daily budget (min ₹100).")
			return
		}
		if body.DailyBudgetRupees == 0 {
			body.DailyBudgetRupees = 500
		}
		if body.DailyBudgetRupees < 100 || body.DailyBudgetRupees > 500000 {
			httpx.WriteError(w, http.StatusBadRequest, "Please provide a valid campaign name and daily budget (min ₹100).")
			return
		}
		obj := body.Objective
		switch obj {
		case "OUTCOME_TRAFFIC", "OUTCOME_SALES", "OUTCOME_ENGAGEMENT", "OUTCOME_LEADS":
		case "":
			obj = "OUTCOME_TRAFFIC"
		default:
			httpx.WriteError(w, http.StatusBadRequest, "Invalid objective")
			return
		}
		res, err := meta.CreateCampaign(r.Context(), body.Name, obj, body.DailyBudgetRupees, body.ProductID, body.TargetURL, body.InstagramPermalink)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		_, campaigns, _ := meta.ListPostsAndCampaigns(r.Context())
		res["campaigns"] = campaigns
		httpx.WriteJSON(w, http.StatusOK, res)

	case "status":
		if strings.TrimSpace(body.ID) == "" || (body.Status != "ACTIVE" && body.Status != "PAUSED" && body.Status != "ARCHIVED") {
			httpx.WriteError(w, http.StatusBadRequest, "Invalid campaign status")
			return
		}
		if err := meta.UpdateCampaignStatus(r.Context(), body.ID, body.Status); err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		_, campaigns, _ := meta.ListPostsAndCampaigns(r.Context())
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "id": body.ID, "status": body.Status, "campaigns": campaigns})

	default:
		httpx.WriteError(w, http.StatusBadRequest, "Unknown action")
	}
}
