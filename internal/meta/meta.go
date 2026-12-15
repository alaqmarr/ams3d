package meta

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"

	"ams3d/internal/cache"
	"ams3d/internal/catalog"
	"ams3d/internal/crypto"
	"ams3d/internal/db"
	"ams3d/internal/settings"

	"github.com/google/uuid"
)

const metaSecretKey = "meta_config"

var reNonDigits = regexp.MustCompile(`[^\d]`)

type Credentials struct {
	GraphApiVersion            string `json:"graphApiVersion"`
	AppId                      string `json:"appId"`
	AppSecret                  string `json:"appSecret"`
	AccessToken                string `json:"accessToken"`
	PageId                     string `json:"pageId"`
	InstagramBusinessAccountId string `json:"instagramBusinessAccountId"`
	InstagramHandle            string `json:"instagramHandle"`
	AdAccountId                string `json:"adAccountId"`
	CatalogId                  string `json:"catalogId"`
	PixelId                    string `json:"pixelId"`
	CapiTestEventCode          string `json:"capiTestEventCode"`
	AutoTagProductOnPublish    bool   `json:"autoTagProductOnPublish"`
}

type Capabilities struct {
	InstagramPublishing bool `json:"instagramPublishing"`
	AdsManager          bool `json:"adsManager"`
	CommerceCatalog     bool `json:"commerceCatalog"`
	PixelAndCapi        bool `json:"pixelAndCapi"`
}

type MaskedStatus struct {
	Configured                 bool         `json:"configured"`
	GraphApiVersion            string       `json:"graphApiVersion"`
	AppId                      string       `json:"appId"`
	HasAppSecret               bool         `json:"hasAppSecret"`
	MaskedAppSecret            string       `json:"maskedAppSecret"`
	HasAccessToken             bool         `json:"hasAccessToken"`
	MaskedAccessToken          string       `json:"maskedAccessToken"`
	PageId                     string       `json:"pageId"`
	InstagramBusinessAccountId string       `json:"instagramBusinessAccountId"`
	InstagramHandle            string       `json:"instagramHandle"`
	AdAccountId                string       `json:"adAccountId"`
	CatalogId                  string       `json:"catalogId"`
	PixelId                    string       `json:"pixelId"`
	CapiTestEventCode          string       `json:"capiTestEventCode"`
	AutoTagProductOnPublish    bool         `json:"autoTagProductOnPublish"`
	Capabilities               Capabilities `json:"capabilities"`
}

func sanitizeAdAccountId(raw string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" {
		return ""
	}
	if strings.HasPrefix(clean, "act_") {
		return clean
	}
	return "act_" + clean
}

func GetCredentials() Credentials {
	def := Credentials{
		GraphApiVersion:            "v21.0",
		InstagramHandle:            "ams3d.in",
		AutoTagProductOnPublish:    true,
	}
	if conn, err := db.GetDB(); err == nil {
		var enc string
		if err := conn.QueryRow(`SELECT encrypted_value FROM integration_secrets WHERE key = ?`, metaSecretKey).Scan(&enc); err == nil && enc != "" {
			if dec, err := crypto.DecryptSecret(enc); err == nil {
				out := def
				if err := json.Unmarshal([]byte(dec), &out); err == nil {
					if out.GraphApiVersion == "" {
						out.GraphApiVersion = "v21.0"
					}
					return out
				}
			}
		}
	}

	ver := strings.TrimSpace(os.Getenv("META_GRAPH_VERSION"))
	if ver == "" {
		ver = "v21.0"
	}
	handle := strings.TrimSpace(os.Getenv("META_IG_HANDLE"))
	if handle == "" {
		handle = "ams3d.in"
	}
	return Credentials{
		GraphApiVersion:            ver,
		AppId:                      strings.TrimSpace(os.Getenv("META_APP_ID")),
		AppSecret:                  strings.TrimSpace(os.Getenv("META_APP_SECRET")),
		AccessToken:                strings.TrimSpace(os.Getenv("META_ACCESS_TOKEN")),
		PageId:                     strings.TrimSpace(os.Getenv("META_PAGE_ID")),
		InstagramBusinessAccountId: strings.TrimSpace(os.Getenv("META_IG_BUSINESS_ID")),
		InstagramHandle:            handle,
		AdAccountId:                sanitizeAdAccountId(os.Getenv("META_AD_ACCOUNT_ID")),
		CatalogId:                  strings.TrimSpace(os.Getenv("META_CATALOG_ID")),
		PixelId:                    strings.TrimSpace(os.Getenv("META_PIXEL_ID")),
		CapiTestEventCode:          strings.TrimSpace(os.Getenv("META_CAPI_TEST_CODE")),
		AutoTagProductOnPublish:    true,
	}
}

func GetMaskedStatus() MaskedStatus {
	c := GetCredentials()
	hasToken := c.AccessToken != ""
	hasIg := hasToken && c.InstagramBusinessAccountId != ""
	hasAds := hasToken && c.AdAccountId != ""
	hasCatalog := hasToken && c.CatalogId != ""
	hasPixel := c.PixelId != ""

	return MaskedStatus{
		Configured:                 hasToken || hasPixel || c.AppId != "" || c.InstagramHandle != "",
		GraphApiVersion:            c.GraphApiVersion,
		AppId:                      c.AppId,
		HasAppSecret:               c.AppSecret != "",
		MaskedAppSecret:            crypto.MaskSecret(c.AppSecret),
		HasAccessToken:             hasToken,
		MaskedAccessToken:          crypto.MaskSecret(c.AccessToken),
		PageId:                     c.PageId,
		InstagramBusinessAccountId: c.InstagramBusinessAccountId,
		InstagramHandle:            c.InstagramHandle,
		AdAccountId:                c.AdAccountId,
		CatalogId:                  c.CatalogId,
		PixelId:                    c.PixelId,
		CapiTestEventCode:          c.CapiTestEventCode,
		AutoTagProductOnPublish:    c.AutoTagProductOnPublish,
		Capabilities: Capabilities{
			InstagramPublishing: hasIg,
			AdsManager:          hasAds,
			CommerceCatalog:     hasCatalog,
			PixelAndCapi:        hasPixel,
		},
	}
}

type PartialCredsInput struct {
	GraphApiVersion            *string `json:"graphApiVersion"`
	AppId                      *string `json:"appId"`
	AppSecret                  *string `json:"appSecret"`
	AccessToken                *string `json:"accessToken"`
	PageId                     *string `json:"pageId"`
	InstagramBusinessAccountId *string `json:"instagramBusinessAccountId"`
	InstagramHandle            *string `json:"instagramHandle"`
	AdAccountId                *string `json:"adAccountId"`
	CatalogId                  *string `json:"catalogId"`
	PixelId                    *string `json:"pixelId"`
	CapiTestEventCode          *string `json:"capiTestEventCode"`
	AutoTagProductOnPublish    *bool   `json:"autoTagProductOnPublish"`
}

func SaveCredentials(in PartialCredsInput) error {
	existing := GetCredentials()
	resolveSecret := func(nextVal *string, prevVal string) string {
		if nextVal == nil {
			return prevVal
		}
		trimmed := strings.TrimSpace(*nextVal)
		if strings.Contains(trimmed, "•") && prevVal != "" {
			return prevVal
		}
		return trimmed
	}
	resolveStr := func(nextVal *string, prevVal string) string {
		if nextVal == nil {
			return prevVal
		}
		return strings.TrimSpace(*nextVal)
	}

	ver := resolveStr(in.GraphApiVersion, existing.GraphApiVersion)
	if ver == "" {
		ver = "v21.0"
	}
	autoTag := existing.AutoTagProductOnPublish
	if in.AutoTagProductOnPublish != nil {
		autoTag = *in.AutoTagProductOnPublish
	}

	merged := Credentials{
		GraphApiVersion:            ver,
		AppId:                      resolveStr(in.AppId, existing.AppId),
		AppSecret:                  resolveSecret(in.AppSecret, existing.AppSecret),
		AccessToken:                resolveSecret(in.AccessToken, existing.AccessToken),
		PageId:                     resolveStr(in.PageId, existing.PageId),
		InstagramBusinessAccountId: resolveStr(in.InstagramBusinessAccountId, existing.InstagramBusinessAccountId),
		InstagramHandle:            strings.TrimPrefix(resolveStr(in.InstagramHandle, existing.InstagramHandle), "@"),
		AdAccountId:                sanitizeAdAccountId(resolveStr(in.AdAccountId, existing.AdAccountId)),
		CatalogId:                  resolveStr(in.CatalogId, existing.CatalogId),
		PixelId:                    resolveStr(in.PixelId, existing.PixelId),
		CapiTestEventCode:          resolveStr(in.CapiTestEventCode, existing.CapiTestEventCode),
		AutoTagProductOnPublish:    autoTag,
	}

	raw, err := json.Marshal(merged)
	if err != nil {
		return err
	}
	enc, err := crypto.EncryptSecret(string(raw))
	if err != nil {
		return err
	}
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	_, err = conn.Exec(`
		INSERT INTO integration_secrets (key, encrypted_value, updated_at)
		VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at
	`, metaSecretKey, enc, time.Now().Unix())
	if err == nil {
		cache.InvalidatePrefix(context.Background(), "meta:")
	}
	return err
}

func ClearCredentials() error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	_, err = conn.Exec(`DELETE FROM integration_secrets WHERE key = ?`, metaSecretKey)
	if err == nil {
		cache.InvalidatePrefix(context.Background(), "meta:")
	}
	return err
}

func GraphFetch(ctx context.Context, creds Credentials, method, path string, query map[string]string, body any, out any) error {
	if creds.AccessToken == "" {
		return errors.New("Meta System User / Page Access Token is not configured yet.")
	}
	version := creds.GraphApiVersion
	if version == "" {
		version = "v21.0"
	}
	cleanPath := strings.TrimLeft(path, "/")
	u, err := url.Parse(fmt.Sprintf("https://graph.facebook.com/%s/%s", version, cleanPath))
	if err != nil {
		return err
	}
	q := u.Query()
	for k, v := range query {
		if v != "" {
			q.Set(k, v)
		}
	}
	q.Set("access_token", creds.AccessToken)
	u.RawQuery = q.Encode()

	var bodyReader io.Reader
	if body != nil {
		buf, err := json.Marshal(body)
		if err != nil {
			return err
		}
		bodyReader = bytes.NewReader(buf)
	}

	if method == "" {
		method = http.MethodGet
	}
	req, err := http.NewRequestWithContext(ctx, method, u.String(), bodyReader)
	if err != nil {
		return err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	rawBytes, _ := io.ReadAll(resp.Body)
	var errWrap struct {
		Error *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	_ = json.Unmarshal(rawBytes, &errWrap)

	if resp.StatusCode < 200 || resp.StatusCode >= 300 || errWrap.Error != nil {
		msg := fmt.Sprintf("Meta Graph API returned HTTP %d.", resp.StatusCode)
		if errWrap.Error != nil && errWrap.Error.Message != "" {
			msg = errWrap.Error.Message
		}
		return errors.New(msg)
	}

	if out != nil && len(rawBytes) > 0 {
		_ = json.Unmarshal(rawBytes, out)
	}
	return nil
}

type DiagnosticCheck struct {
	Surface string `json:"surface"`
	OK      bool   `json:"ok"`
	Detail  string `json:"detail"`
}

func TestConnection(ctx context.Context) map[string]any {
	creds := GetCredentials()
	checks := make([]DiagnosticCheck, 0)

	if creds.AccessToken == "" {
		detail := "Pixel ID not entered."
		if creds.PixelId != "" {
			detail = fmt.Sprintf("Browser Pixel %s active on storefront.", creds.PixelId)
		}
		return map[string]any{
			"ok":      false,
			"message": "Save a Meta Graph API Access Token first.",
			"checks": []DiagnosticCheck{
				{Surface: "Access Token", OK: false, Detail: "Missing System User or Page Access Token."},
				{Surface: "Meta Pixel", OK: creds.PixelId != "", Detail: detail},
			},
		}
	}

	if creds.InstagramBusinessAccountId != "" {
		var ig struct {
			Username       string `json:"username"`
			FollowersCount int    `json:"followers_count"`
			MediaCount     int    `json:"media_count"`
		}
		err := GraphFetch(ctx, creds, http.MethodGet, creds.InstagramBusinessAccountId, map[string]string{
			"fields": "id,username,name,followers_count,media_count",
		}, nil, &ig)
		if err != nil {
			checks = append(checks, DiagnosticCheck{Surface: "Instagram Business", OK: false, Detail: err.Error()})
		} else {
			uname := ig.Username
			if uname == "" {
				uname = creds.InstagramHandle
			}
			checks = append(checks, DiagnosticCheck{
				Surface: "Instagram Business",
				OK:      true,
				Detail:  fmt.Sprintf("@%s · %d followers · %d posts", uname, ig.FollowersCount, ig.MediaCount),
			})
		}
	} else {
		checks = append(checks, DiagnosticCheck{
			Surface: "Instagram Business",
			OK:      false,
			Detail:  "Instagram Business Account ID not configured.",
		})
	}

	if creds.AdAccountId != "" {
		var adAcc struct {
			Name     string `json:"name"`
			Currency string `json:"currency"`
		}
		err := GraphFetch(ctx, creds, http.MethodGet, creds.AdAccountId, map[string]string{
			"fields": "id,name,currency,account_status",
		}, nil, &adAcc)
		if err != nil {
			checks = append(checks, DiagnosticCheck{Surface: "Meta Ads Account", OK: false, Detail: err.Error()})
		} else {
			n := adAcc.Name
			if n == "" {
				n = creds.AdAccountId
			}
			cur := adAcc.Currency
			if cur == "" {
				cur = "INR"
			}
			checks = append(checks, DiagnosticCheck{
				Surface: "Meta Ads Account",
				OK:      true,
				Detail:  fmt.Sprintf("%s (%s)", n, cur),
			})
		}
	}

	if creds.CatalogId != "" {
		var cat struct {
			Name         string `json:"name"`
			ProductCount int    `json:"product_count"`
		}
		err := GraphFetch(ctx, creds, http.MethodGet, creds.CatalogId, map[string]string{
			"fields": "id,name,product_count",
		}, nil, &cat)
		if err != nil {
			checks = append(checks, DiagnosticCheck{Surface: "Commerce Catalog", OK: false, Detail: err.Error()})
		} else {
			n := cat.Name
			if n == "" {
				n = creds.CatalogId
			}
			checks = append(checks, DiagnosticCheck{
				Surface: "Commerce Catalog",
				OK:      true,
				Detail:  fmt.Sprintf("%s (%d items)", n, cat.ProductCount),
			})
		}
	}

	pxDetail := "Pixel ID not configured."
	if creds.PixelId != "" {
		pxDetail = fmt.Sprintf("Pixel %s enabled (Browser + Conversions API).", creds.PixelId)
	}
	checks = append(checks, DiagnosticCheck{Surface: "Pixel & CAPI", OK: creds.PixelId != "", Detail: pxDetail})

	anyOK := false
	for _, c := range checks {
		if c.OK {
			anyOK = true
			break
		}
	}
	msg := "All Meta API checks failed."
	if anyOK {
		msg = "Meta Graph API diagnostics completed."
	}
	return map[string]any{"ok": anyOK, "message": msg, "checks": checks}
}

func resolveAbsURL(u, siteURL string) string {
	clean := strings.TrimSpace(u)
	if clean == "" {
		return ""
	}
	if strings.HasPrefix(clean, "http://") || strings.HasPrefix(clean, "https://") {
		return clean
	}
	base := strings.TrimRight(siteURL, "/")
	if base == "" {
		base = "https://ams4printing.com"
	}
	if !strings.HasPrefix(clean, "/") {
		clean = "/" + clean
	}
	return base + clean
}

// SendPurchaseCapiEvent sends a server-side Purchase conversion event if Pixel+Token are configured.
func SendPurchaseCapiEvent(ctx context.Context, eventID, sourceURL, email, phone, city, state, pin, clientIP, userAgent string, totalRupees float64, productIDs []string, numItems int) {
	userData := map[string]any{}
	if email != "" {
		userData["em"] = []string{crypto.SHA256Lower(email)}
	}
	if cleanPhone := reNonDigits.ReplaceAllString(phone, ""); cleanPhone != "" {
		userData["ph"] = []string{crypto.SHA256Lower(cleanPhone)}
	}
	if city != "" {
		userData["ct"] = []string{crypto.SHA256Lower(strings.ReplaceAll(city, " ", ""))}
	}
	if state != "" {
		userData["st"] = []string{crypto.SHA256Lower(strings.ReplaceAll(state, " ", ""))}
	}
	if pin != "" {
		userData["zp"] = []string{crypto.SHA256Lower(pin)}
	}
	userData["country"] = []string{crypto.SHA256Lower("in")}
	if clientIP != "" {
		userData["client_ip_address"] = clientIP
	}
	if userAgent != "" {
		userData["client_user_agent"] = userAgent
	}

	_, _ = sendCapiEvent(ctx, "Purchase", eventID, sourceURL, userData, map[string]any{
		"currency":     "INR",
		"value":        totalRupees,
		"content_ids":  productIDs,
		"num_items":    numItems,
		"content_type": "product",
	})
}

// SendTestPageViewCapi fires a test PageView event for Meta Hub diagnostics.
func SendTestPageViewCapi(ctx context.Context, eventID, sourceURL string) (map[string]any, error) {
	return sendCapiEvent(ctx, "PageView", eventID, sourceURL, map[string]any{}, nil)
}

func sendCapiEvent(ctx context.Context, eventName, eventID, sourceURL string, userData, customData map[string]any) (map[string]any, error) {
	creds := GetCredentials()
	if creds.PixelId == "" || creds.AccessToken == "" {
		return map[string]any{
			"sent":   false,
			"reason": "Meta Pixel or Access Token not configured.",
		}, nil
	}

	ev := map[string]any{
		"event_name":    eventName,
		"event_time":    time.Now().Unix(),
		"event_id":      eventID,
		"action_source": "website",
		"user_data":     userData,
	}
	if sourceURL != "" {
		ev["event_source_url"] = sourceURL
	}
	if customData != nil {
		ev["custom_data"] = customData
	}

	payload := map[string]any{"data": []any{ev}}
	if creds.CapiTestEventCode != "" {
		payload["test_event_code"] = creds.CapiTestEventCode
	}

	var res struct {
		EventsReceived *int `json:"events_received"`
	}
	if err := GraphFetch(ctx, creds, http.MethodPost, creds.PixelId+"/events", nil, payload, &res); err != nil {
		return nil, err
	}
	recv := 1
	if res.EventsReceived != nil {
		recv = *res.EventsReceived
	}
	return map[string]any{"sent": true, "eventsReceived": recv}, nil
}

// LinkInstagramPost links an IG post/reel permalink to a product.
func LinkInstagramPost(ctx context.Context, productID, permalink, igMediaID, imageURL, caption, handle, mediaType string) (string, error) {
	conn, err := db.GetDB()
	if err != nil {
		return "", err
	}
	var existingMediaID, pName, pShort string
	err = conn.QueryRow(`SELECT instagram_media_id, name, short_description FROM products WHERE id = ?`, productID).Scan(&existingMediaID, &pName, &pShort)
	if err != nil {
		return "", errors.New("Target product not found.")
	}

	normURL := strings.TrimSpace(permalink)
	if normURL != "" && !strings.HasPrefix(normURL, "http://") && !strings.HasPrefix(normURL, "https://") {
		normURL = "https://" + normURL
	}
	finalMediaID := strings.TrimSpace(igMediaID)
	if finalMediaID == "" {
		finalMediaID = strings.TrimSpace(existingMediaID)
	}
	now := time.Now().Unix()

	_, err = conn.Exec(`UPDATE products SET instagram_post_url = ?, instagram_media_id = ?, updated_at = ? WHERE id = ?`,
		normURL, finalMediaID, now, productID)
	if err != nil {
		return "", err
	}

	if normURL != "" || igMediaID != "" {
		var postID, oldPermalink string
		if strings.TrimSpace(igMediaID) != "" {
			_ = conn.QueryRow(`SELECT id, permalink FROM meta_posts WHERE ig_media_id = ? LIMIT 1`, strings.TrimSpace(igMediaID)).Scan(&postID, &oldPermalink)
		} else {
			_ = conn.QueryRow(`SELECT id, permalink FROM meta_posts WHERE permalink = ? LIMIT 1`, normURL).Scan(&postID, &oldPermalink)
		}

		if postID != "" {
			useLink := normURL
			if useLink == "" {
				useLink = oldPermalink
			}
			_, _ = conn.Exec(`UPDATE meta_posts SET product_id = ?, permalink = ?, updated_at = ? WHERE id = ?`, productID, useLink, now, postID)
		} else {
			creds := GetCredentials()
			h := strings.TrimPrefix(strings.TrimSpace(handle), "@")
			if h == "" {
				h = creds.InstagramHandle
			}
			if h == "" {
				h = "ams3d.in"
			}
			capText := strings.TrimSpace(caption)
			if capText == "" {
				capText = strings.TrimSpace(pShort)
			}
			if capText == "" {
				capText = pName
			}
			mt := mediaType
			if mt == "" {
				mt = "IMAGE"
			}
			_, _ = conn.Exec(`
				INSERT INTO meta_posts (id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, published_at, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 'synced', ?, ?, ?)
			`, uuid.NewString(), productID, h, strings.TrimSpace(igMediaID), normURL, mt, strings.TrimSpace(imageURL), capText, now, now, now)
		}
	}

	catalog.InvalidateCatalogCaches(ctx)
	cache.InvalidatePrefix(ctx, "meta:")
	return normURL, nil
}

// CreateManualShowcasePost adds a curated or manual Instagram post entry for storefront display.
func CreateManualShowcasePost(ctx context.Context, productID, permalink, imageURL, mediaType, caption, hashtags, handle string) (string, error) {
	conn, err := db.GetDB()
	if err != nil {
		return "", err
	}

	resolvedProductID := strings.TrimSpace(productID)
	resolvedImg := strings.TrimSpace(imageURL)
	var pName, pShort, fallbackImg string
	if resolvedProductID != "" {
		if err := conn.QueryRow(`SELECT name, short_description FROM products WHERE id = ?`, resolvedProductID).Scan(&pName, &pShort); err != nil {
			resolvedProductID = ""
		} else {
			_ = conn.QueryRow(`SELECT url FROM product_images WHERE product_id = ? ORDER BY sort_order ASC LIMIT 1`, resolvedProductID).Scan(&fallbackImg)
			if resolvedImg == "" {
				resolvedImg = strings.TrimSpace(fallbackImg)
			}
		}
	}
	if resolvedImg == "" {
		return "", errors.New("Upload or enter an image URL (or select a product with a photo).")
	}

	creds := GetCredentials()
	h := strings.TrimPrefix(strings.TrimSpace(handle), "@")
	if h == "" {
		h = strings.TrimPrefix(strings.TrimSpace(creds.InstagramHandle), "@")
	}
	if h == "" {
		h = "ams3d.in"
	}

	normURL := strings.TrimSpace(permalink)
	if normURL == "" {
		normURL = "https://instagram.com/" + h
	} else if !strings.HasPrefix(normURL, "http://") && !strings.HasPrefix(normURL, "https://") {
		normURL = "https://" + normURL
	}

	mt := strings.TrimSpace(mediaType)
	switch mt {
	case "REELS", "CAROUSEL_ALBUM", "IMAGE":
	default:
		mt = "IMAGE"
	}

	capText := strings.TrimSpace(caption)
	if capText == "" {
		capText = strings.TrimSpace(pShort)
	}
	if capText == "" {
		capText = strings.TrimSpace(pName)
	}

	now := time.Now().Unix()
	postID := uuid.NewString()
	var pidArg any = nil
	if resolvedProductID != "" {
		pidArg = resolvedProductID
	}

	_, err = conn.Exec(`
		INSERT INTO meta_posts (id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, published_at, created_at, updated_at)
		VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, 'synced', ?, ?, ?)
	`, postID, pidArg, h, normURL, mt, resolvedImg, capText, strings.TrimSpace(hashtags), now, now, now)
	if err != nil {
		return "", err
	}

	if resolvedProductID != "" && (strings.Contains(normURL, "/p/") || strings.Contains(normURL, "/reel/")) {
		_, _ = conn.Exec(`UPDATE products SET instagram_post_url = ?, updated_at = ? WHERE id = ?`, normURL, now, resolvedProductID)
		catalog.InvalidateCatalogCaches(ctx)
	}
	cache.InvalidatePrefix(ctx, "meta:")
	return postID, nil
}

// DeletePost removes a post from meta_posts and clears matching product link if set.
func DeletePost(ctx context.Context, postID string) error {
	cleanID := strings.TrimSpace(postID)
	if cleanID == "" {
		return errors.New("Post ID is required.")
	}
	conn, err := db.GetDB()
	if err != nil {
		return err
	}

	var linkedPID sql.NullString
	var permalink string
	_ = conn.QueryRow(`SELECT product_id, COALESCE(permalink, '') FROM meta_posts WHERE id = ? LIMIT 1`, cleanID).Scan(&linkedPID, &permalink)

	if _, err := conn.Exec(`DELETE FROM meta_posts WHERE id = ?`, cleanID); err != nil {
		return err
	}

	if linkedPID.Valid && linkedPID.String != "" {
		var prodURL string
		_ = conn.QueryRow(`SELECT COALESCE(instagram_post_url, '') FROM products WHERE id = ? LIMIT 1`, linkedPID.String).Scan(&prodURL)
		if prodURL != "" && (prodURL == permalink || permalink == "") {
			_, _ = conn.Exec(`UPDATE products SET instagram_post_url = '', instagram_media_id = '', updated_at = ? WHERE id = ?`, time.Now().Unix(), linkedPID.String)
		}
		catalog.InvalidateCatalogCaches(ctx)
	}
	cache.InvalidatePrefix(ctx, "meta:")
	return nil
}

// UnlinkInstagramPost removes IG post/product associations.
func UnlinkInstagramPost(ctx context.Context, postID, productID string) error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	now := time.Now().Unix()
	if postID != "" {
		var linkedPID sql.NullString
		_ = conn.QueryRow(`SELECT product_id FROM meta_posts WHERE id = ?`, postID).Scan(&linkedPID)
		if linkedPID.Valid && linkedPID.String != "" {
			_, _ = conn.Exec(`UPDATE products SET instagram_post_url = '', instagram_media_id = '', updated_at = ? WHERE id = ?`, now, linkedPID.String)
		}
		_, _ = conn.Exec(`UPDATE meta_posts SET product_id = NULL, updated_at = ? WHERE id = ?`, now, postID)
	}
	if productID != "" {
		_, _ = conn.Exec(`UPDATE products SET instagram_post_url = '', instagram_media_id = '', updated_at = ? WHERE id = ?`, now, productID)
	}
	catalog.InvalidateCatalogCaches(ctx)
	cache.InvalidatePrefix(ctx, "meta:")
	return nil
}

// PublishInstagramPost publishes an IMAGE or REELS post to Instagram via Graph API.
func PublishInstagramPost(ctx context.Context, productID, imageURL, mediaType, caption, hashtags string, autoLinkProduct *bool, attachShoppingTag bool) (map[string]any, error) {
	creds := GetCredentials()
	if creds.AccessToken == "" || creds.InstagramBusinessAccountId == "" {
		return nil, errors.New("Instagram Business Account ID and Meta Access Token must be configured in Credentials before live publishing.")
	}
	cfg, _ := settings.GetSiteConfig(ctx)
	absMediaURL := resolveAbsURL(imageURL, cfg.Seo.SiteUrl)
	if absMediaURL == "" {
		return nil, errors.New("A public image or video URL is required to publish.")
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	now := time.Now().Unix()
	postID := uuid.NewString()
	mt := "IMAGE"
	if mediaType == "REELS" {
		mt = "REELS"
	}
	handle := creds.InstagramHandle
	if handle == "" {
		handle = "ams3d.in"
	}

	var linkedSlug, linkedSku, linkedMetaID string
	hasLinked := false
	if productID != "" {
		if err := conn.QueryRow(`SELECT slug, sku, meta_catalog_item_id FROM products WHERE id = ?`, productID).Scan(&linkedSlug, &linkedSku, &linkedMetaID); err == nil {
			hasLinked = true
		}
	}
	var productIDPtr any = nil
	if hasLinked {
		productIDPtr = productID
	}

	var capParts []string
	if t := strings.TrimSpace(caption); t != "" {
		capParts = append(capParts, t)
	}
	if h := strings.TrimSpace(hashtags); h != "" {
		capParts = append(capParts, h)
	}
	containerBody := map[string]any{
		"caption": strings.Join(capParts, "\n\n"),
	}
	if mt == "REELS" {
		containerBody["media_type"] = "REELS"
		containerBody["video_url"] = absMediaURL
	} else {
		containerBody["image_url"] = absMediaURL
	}
	if attachShoppingTag && hasLinked && (linkedMetaID != "" || linkedSku != "") {
		tagID := linkedMetaID
		if tagID == "" {
			tagID = linkedSku
		}
		containerBody["product_tags"] = []map[string]any{
			{"product_id": tagID, "x": 0.5, "y": 0.5},
		}
	}

	failAndLog := func(err error) (map[string]any, error) {
		_, _ = conn.Exec(`
			INSERT INTO meta_posts (id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, error_message, created_at, updated_at)
			VALUES (?, ?, ?, '', '', ?, ?, ?, ?, 'failed', ?, ?, ?)
		`, postID, productIDPtr, handle, mt, imageURL, strings.TrimSpace(caption), strings.TrimSpace(hashtags), err.Error(), now, now)
		return nil, err
	}

	var container struct {
		ID string `json:"id"`
	}
	if err := GraphFetch(ctx, creds, http.MethodPost, creds.InstagramBusinessAccountId+"/media", nil, containerBody, &container); err != nil {
		return failAndLog(err)
	}
	if container.ID == "" {
		return failAndLog(errors.New("Meta API did not return a media creation container ID."))
	}

	var published struct {
		ID string `json:"id"`
	}
	if err := GraphFetch(ctx, creds, http.MethodPost, creds.InstagramBusinessAccountId+"/media_publish", nil, map[string]any{"creation_id": container.ID}, &published); err != nil {
		return failAndLog(err)
	}
	mediaID := published.ID
	if mediaID == "" {
		mediaID = container.ID
	}

	var permalink string
	var details struct {
		Permalink string `json:"permalink"`
	}
	if err := GraphFetch(ctx, creds, http.MethodGet, mediaID, map[string]string{"fields": "id,permalink"}, nil, &details); err == nil {
		permalink = details.Permalink
	}

	_, _ = conn.Exec(`
		INSERT INTO meta_posts (id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, published_at, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
	`, postID, productIDPtr, handle, mediaID, permalink, mt, imageURL, strings.TrimSpace(caption), strings.TrimSpace(hashtags), now, now, now)

	autoLink := creds.AutoTagProductOnPublish
	if autoLinkProduct != nil {
		autoLink = *autoLinkProduct
	}
	shouldAutoTag := autoLink && hasLinked && permalink != ""
	var taggedSlug any = nil
	if shouldAutoTag {
		_, _ = conn.Exec(`UPDATE products SET instagram_post_url = ?, instagram_media_id = ?, updated_at = ? WHERE id = ?`,
			permalink, mediaID, now, productID)
		catalog.InvalidateCatalogCaches(ctx)
		taggedSlug = linkedSlug
	}
	cache.InvalidatePrefix(ctx, "meta:")

	res := map[string]any{
		"ok":        true,
		"postId":    postID,
		"igMediaId": mediaID,
		"permalink": permalink,
	}
	if taggedSlug != nil {
		res["taggedProductSlug"] = taggedSlug
	}
	return res, nil
}

// SyncInstagramMedia pulls recent IG media and auto-matches products by SKU, name, or slug.
func SyncInstagramMedia(ctx context.Context) (int, int, error) {
	creds := GetCredentials()
	if creds.AccessToken == "" || creds.InstagramBusinessAccountId == "" {
		return 0, 0, errors.New("Instagram Business Account ID and Meta Access Token must be configured to sync media.")
	}

	var res struct {
		Data []struct {
			ID            string `json:"id"`
			Caption       string `json:"caption"`
			MediaType     string `json:"media_type"`
			MediaUrl      string `json:"media_url"`
			ThumbnailUrl  string `json:"thumbnail_url"`
			Permalink     string `json:"permalink"`
			Timestamp     string `json:"timestamp"`
			LikeCount     int    `json:"like_count"`
			CommentsCount int    `json:"comments_count"`
		} `json:"data"`
	}
	if err := GraphFetch(ctx, creds, http.MethodGet, creds.InstagramBusinessAccountId+"/media", map[string]string{
		"fields": "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
		"limit":  "25",
	}, nil, &res); err != nil {
		return 0, 0, err
	}

	conn, err := db.GetDB()
	if err != nil {
		return 0, 0, err
	}
	activeProducts, _ := catalog.GetActiveProducts(ctx, false, "", false)
	now := time.Now().Unix()
	handle := creds.InstagramHandle
	if handle == "" {
		handle = "ams3d.in"
	}

	syncedCount := 0
	autoMatchedCount := 0
	for _, item := range res.Data {
		var existingID, oldPermalink, oldImg, oldCap string
		var oldProductID sql.NullString
		err := conn.QueryRow(`SELECT id, product_id, permalink, image_url, caption FROM meta_posts WHERE ig_media_id = ? LIMIT 1`, item.ID).
			Scan(&existingID, &oldProductID, &oldPermalink, &oldImg, &oldCap)
		exists := err == nil

		var matchedID string
		if exists && oldProductID.Valid {
			matchedID = oldProductID.String
		}
		if matchedID == "" && item.Caption != "" {
			lower := strings.ToLower(item.Caption)
			for _, p := range activeProducts {
				if (p.SKU != "" && strings.Contains(lower, strings.ToLower(p.SKU))) ||
					strings.Contains(lower, strings.ToLower(p.Name)) ||
					strings.Contains(lower, strings.ToLower(p.Slug)) {
					matchedID = p.ID
					autoMatchedCount++
					if item.Permalink != "" && p.InstagramPostUrl == "" {
						_, _ = conn.Exec(`UPDATE products SET instagram_post_url = ?, instagram_media_id = ?, updated_at = ? WHERE id = ?`,
							item.Permalink, item.ID, now, p.ID)
					}
					break
				}
			}
		}

		mappedType := "IMAGE"
		if item.MediaType == "VIDEO" {
			mappedType = "REELS"
		} else if item.MediaType == "CAROUSEL_ALBUM" {
			mappedType = "CAROUSEL_ALBUM"
		}

		img := item.ThumbnailUrl
		if img == "" {
			img = item.MediaUrl
		}
		var matchedPtr any = nil
		if matchedID != "" {
			matchedPtr = matchedID
		}

		if exists {
			link := item.Permalink
			if link == "" {
				link = oldPermalink
			}
			useImg := img
			if useImg == "" {
				useImg = oldImg
			}
			useCap := item.Caption
			if useCap == "" {
				useCap = oldCap
			}
			_, _ = conn.Exec(`
				UPDATE meta_posts SET product_id = ?, permalink = ?, media_type = ?, image_url = ?, caption = ?, likes_count = ?, comments_count = ?, updated_at = ? WHERE id = ?
			`, matchedPtr, link, mappedType, useImg, useCap, item.LikeCount, item.CommentsCount, now, existingID)
		} else {
			pubSec := now
			if item.Timestamp != "" {
				if t, err := time.Parse(time.RFC3339, item.Timestamp); err == nil {
					pubSec = t.Unix()
				}
			}
			_, _ = conn.Exec(`
				INSERT INTO meta_posts (id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, likes_count, comments_count, published_at, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 'synced', ?, ?, ?, ?, ?)
			`, uuid.NewString(), matchedPtr, handle, item.ID, item.Permalink, mappedType, img, item.Caption, item.LikeCount, item.CommentsCount, pubSec, now, now)
		}
		syncedCount++
	}

	if autoMatchedCount > 0 {
		catalog.InvalidateCatalogCaches(ctx)
	}
	cache.InvalidatePrefix(ctx, "meta:")
	return syncedCount, autoMatchedCount, nil
}

// GetMediaComments fetches IG comments for a media item.
func GetMediaComments(ctx context.Context, igMediaID string) ([]map[string]any, error) {
	creds := GetCredentials()
	var res struct {
		Data []map[string]any `json:"data"`
	}
	if err := GraphFetch(ctx, creds, http.MethodGet, igMediaID+"/comments", map[string]string{
		"fields": "id,text,username,timestamp,like_count",
		"limit":  "30",
	}, nil, &res); err != nil {
		return nil, err
	}
	if res.Data == nil {
		return make([]map[string]any, 0), nil
	}
	return res.Data, nil
}

// ReplyToComment posts a reply to an IG comment.
func ReplyToComment(ctx context.Context, commentID, message string) (map[string]any, error) {
	creds := GetCredentials()
	var res map[string]any
	err := GraphFetch(ctx, creds, http.MethodPost, commentID+"/replies", nil, map[string]any{"message": strings.TrimSpace(message)}, &res)
	if res == nil {
		res = map[string]any{}
	}
	return res, err
}

// SyncProductsToCatalog pushes active products to the Meta Commerce Catalog batch API.
func SyncProductsToCatalog(ctx context.Context) (int, []string, error) {
	creds := GetCredentials()
	if creds.AccessToken == "" || creds.CatalogId == "" {
		return 0, nil, errors.New("Meta Catalog ID and Access Token must be configured to push catalog items via Graph API.")
	}
	cfg, _ := settings.GetSiteConfig(ctx)
	activeProducts, err := catalog.GetActiveProducts(ctx, false, "", false)
	if err != nil {
		return 0, nil, err
	}
	siteURL := strings.TrimRight(cfg.Seo.SiteUrl, "/")
	if siteURL == "" {
		siteURL = "https://ams4printing.com"
	}
	currency := cfg.Brand.CurrencyCode
	if currency == "" {
		currency = "INR"
	}

	requests := make([]map[string]any, 0, len(activeProducts))
	for _, p := range activeProducts {
		retailerID := p.SKU
		if retailerID == "" {
			retailerID = p.ID
		}
		imgURL := siteURL + "/brand/ams3d-logo-light.jpg"
		if len(p.Images) > 0 && p.Images[0].URL != "" {
			imgURL = resolveAbsURL(p.Images[0].URL, siteURL)
		}
		desc := p.ShortDescription
		if desc == "" {
			desc = p.Description
		}
		if desc == "" {
			desc = p.Name + " custom 3D print"
		}
		requests = append(requests, map[string]any{
			"method":      "UPDATE",
			"retailer_id": retailerID,
			"data": map[string]any{
				"name":         p.Name,
				"description":  desc,
				"availability": "in stock",
				"condition":    "new",
				"price":        fmt.Sprintf("%.2f %s", float64(p.BasePricePaise)/100.0, currency),
				"url":          siteURL + "/products/" + p.Slug,
				"image_url":    imgURL,
				"brand":        cfg.Brand.BusinessName,
			},
		})
	}

	var out struct {
		Handles []string `json:"handles"`
	}
	if err := GraphFetch(ctx, creds, http.MethodPost, creds.CatalogId+"/batch", nil, map[string]any{
		"item_type": "PRODUCT_ITEM",
		"requests":  requests,
	}, &out); err != nil {
		return 0, nil, err
	}

	conn, err := db.GetDB()
	if err == nil {
		now := time.Now().Unix()
		for _, p := range activeProducts {
			retailerID := p.SKU
			if retailerID == "" {
				retailerID = p.ID
			}
			_, _ = conn.Exec(`UPDATE products SET meta_catalog_item_id = ?, updated_at = ? WHERE id = ?`, retailerID, now, p.ID)
		}
	}
	catalog.InvalidateCatalogCaches(ctx)
	if out.Handles == nil {
		out.Handles = make([]string, 0)
	}
	return len(activeProducts), out.Handles, nil
}

// SyncCampaigns fetches Meta Ad campaigns & insights into SQLite.
func SyncCampaigns(ctx context.Context) (int, error) {
	creds := GetCredentials()
	if creds.AccessToken == "" || creds.AdAccountId == "" {
		return 0, errors.New("Meta Ad Account ID and Access Token must be configured to sync Ads.")
	}
	var res struct {
		Data []struct {
			ID          string `json:"id"`
			Name        string `json:"name"`
			Objective   string `json:"objective"`
			Status      string `json:"status"`
			DailyBudget string `json:"daily_budget"`
			Insights    struct {
				Data []struct {
					Impressions string `json:"impressions"`
					Clicks      string `json:"clicks"`
					Spend       string `json:"spend"`
					Ctr         string `json:"ctr"`
				} `json:"data"`
			} `json:"insights"`
		} `json:"data"`
	}
	if err := GraphFetch(ctx, creds, http.MethodGet, creds.AdAccountId+"/campaigns", map[string]string{
		"fields": "id,name,objective,status,daily_budget,insights{impressions,clicks,spend,ctr}",
		"limit":  "30",
	}, nil, &res); err != nil {
		return 0, err
	}

	conn, err := db.GetDB()
	if err != nil {
		return 0, err
	}
	now := time.Now().Unix()
	count := 0
	for _, camp := range res.Data {
		var imp, clicks int
		var spendPaise int
		var ctr float64
		if len(camp.Insights.Data) > 0 {
			ins := camp.Insights.Data[0]
			_, _ = fmt.Sscan(ins.Impressions, &imp)
			_, _ = fmt.Sscan(ins.Clicks, &clicks)
			var spend float64
			_, _ = fmt.Sscan(ins.Spend, &spend)
			spendPaise = int(math.Round(spend * 100))
			_, _ = fmt.Sscan(ins.Ctr, &ctr)
		}
		dailyBudget := 50000
		if camp.DailyBudget != "" {
			_, _ = fmt.Sscan(camp.DailyBudget, &dailyBudget)
		}
		obj := camp.Objective
		switch obj {
		case "OUTCOME_TRAFFIC", "OUTCOME_SALES", "OUTCOME_ENGAGEMENT", "OUTCOME_LEADS":
		default:
			obj = "OUTCOME_TRAFFIC"
		}
		st := "PAUSED"
		if camp.Status == "ACTIVE" || camp.Status == "ARCHIVED" {
			st = camp.Status
		}

		var existingID string
		if err := conn.QueryRow(`SELECT id FROM meta_campaigns WHERE meta_campaign_id = ? LIMIT 1`, camp.ID).Scan(&existingID); err == nil && existingID != "" {
			_, _ = conn.Exec(`
				UPDATE meta_campaigns SET name = ?, objective = ?, status = ?, daily_budget_paise = ?, impressions = ?, clicks = ?, spend_paise = ?, ctr = ?, last_synced_at = ?, updated_at = ?
				WHERE id = ?
			`, camp.Name, obj, st, dailyBudget, imp, clicks, spendPaise, ctr, now, now, existingID)
		} else {
			_, _ = conn.Exec(`
				INSERT INTO meta_campaigns (id, meta_campaign_id, name, objective, status, daily_budget_paise, currency, impressions, clicks, spend_paise, ctr, last_synced_at, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?)
			`, uuid.NewString(), camp.ID, camp.Name, obj, st, dailyBudget, imp, clicks, spendPaise, ctr, now, now, now)
		}
		count++
	}
	return count, nil
}

// CreateCampaign creates a PAUSED campaign in Meta Ads (if configured) and SQLite.
func CreateCampaign(ctx context.Context, name, objective string, dailyBudgetRupees float64, productID, targetURL, igPermalink string) (map[string]any, error) {
	creds := GetCredentials()
	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	now := time.Now().Unix()
	dailyBudgetPaise := int(math.Max(10000, math.Round(dailyBudgetRupees*100)))

	metaCampID := ""
	mode := "draft"
	var lastSynced any = nil
	if creds.AccessToken != "" && creds.AdAccountId != "" {
		var created struct {
			ID string `json:"id"`
		}
		if err := GraphFetch(ctx, creds, http.MethodPost, creds.AdAccountId+"/campaigns", nil, map[string]any{
			"name":                  strings.TrimSpace(name),
			"objective":             objective,
			"status":                "PAUSED",
			"special_ad_categories": []string{},
			"daily_budget":          dailyBudgetPaise,
		}, &created); err != nil {
			return nil, err
		}
		metaCampID = created.ID
		mode = "live"
		lastSynced = now
	}

	var pidPtr any = nil
	if strings.TrimSpace(productID) != "" {
		pidPtr = strings.TrimSpace(productID)
	}
	id := uuid.NewString()
	_, err = conn.Exec(`
		INSERT INTO meta_campaigns (id, meta_campaign_id, product_id, name, objective, status, daily_budget_paise, currency, target_url, instagram_permalink, last_synced_at, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, 'PAUSED', ?, 'INR', ?, ?, ?, ?, ?)
	`, id, metaCampID, pidPtr, strings.TrimSpace(name), objective, dailyBudgetPaise, strings.TrimSpace(targetURL), strings.TrimSpace(igPermalink), lastSynced, now, now)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"ok":             true,
		"id":             id,
		"metaCampaignId": metaCampID,
		"mode":           mode,
		"status":         "PAUSED",
	}, nil
}

// UpdateCampaignStatus updates campaign status in Meta Ads (when linked) and SQLite.
func UpdateCampaignStatus(ctx context.Context, id, status string) error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	var metaCampID string
	if err := conn.QueryRow(`SELECT meta_campaign_id FROM meta_campaigns WHERE id = ?`, id).Scan(&metaCampID); err != nil {
		return errors.New("Campaign not found.")
	}
	creds := GetCredentials()
	if metaCampID != "" && creds.AccessToken != "" {
		var ignored map[string]any
		if err := GraphFetch(ctx, creds, http.MethodPost, metaCampID, nil, map[string]any{"status": status}, &ignored); err != nil {
			return err
		}
	}
	_, err = conn.Exec(`UPDATE meta_campaigns SET status = ?, updated_at = ? WHERE id = ?`, status, time.Now().Unix(), id)
	return err
}

// ListPostsAndCampaigns returns posts and campaigns enriched with product info.
func ListPostsAndCampaigns(ctx context.Context) ([]map[string]any, []map[string]any, error) {
	conn, err := db.GetDB()
	if err != nil {
		return nil, nil, err
	}
	activeProducts, _ := catalog.GetActiveProducts(ctx, false, "", false)
	prodMap := make(map[string]catalog.HydratedProduct, len(activeProducts))
	for _, p := range activeProducts {
		prodMap[p.ID] = p
	}

	posts := make([]map[string]any, 0)
	prows, err := conn.Query(`
		SELECT id, product_id, ig_account_handle, ig_media_id, permalink, media_type, image_url, caption, hashtags, status, likes_count, comments_count, impressions, reach, saved, error_message, published_at, created_at, updated_at
		FROM meta_posts ORDER BY created_at DESC
	`)
	if err == nil {
		for prows.Next() {
			var id, handle, mediaID, permalink, mType, imgURL, caption, tags, status, errMsg string
			var pid sql.NullString
			var likes, comments, imp, reach, saved int
			var pubSec sql.NullInt64
			var createdSec, updatedSec int64
			if err := prows.Scan(&id, &pid, &handle, &mediaID, &permalink, &mType, &imgURL, &caption, &tags, &status, &likes, &comments, &imp, &reach, &saved, &errMsg, &pubSec, &createdSec, &updatedSec); err != nil {
				continue
			}
			var pidVal any = nil
			var pName, pSlug, pSku string
			if pid.Valid && pid.String != "" {
				pidVal = pid.String
				if pr, ok := prodMap[pid.String]; ok {
					pName = pr.Name
					pSlug = pr.Slug
					pSku = pr.SKU
				}
			}
			posts = append(posts, map[string]any{
				"id":              id,
				"productId":       pidVal,
				"igAccountHandle": handle,
				"igMediaId":       mediaID,
				"permalink":       permalink,
				"mediaType":       mType,
				"imageUrl":        imgURL,
				"caption":         caption,
				"hashtags":        tags,
				"status":          status,
				"likesCount":      likes,
				"commentsCount":   comments,
				"impressions":     imp,
				"reach":           reach,
				"saved":           saved,
				"errorMessage":    errMsg,
				"publishedAt":     db.NullUnixToISO(pubSec),
				"createdAt":       db.UnixToISO(createdSec),
				"updatedAt":       db.UnixToISO(updatedSec),
				"productName":     pName,
				"productSlug":     pSlug,
				"productSku":      pSku,
			})
		}
		prows.Close()
	}

	campaigns := make([]map[string]any, 0)
	crows, err := conn.Query(`
		SELECT id, meta_campaign_id, meta_adset_id, meta_ad_id, product_id, name, objective, status, daily_budget_paise, currency, target_url, instagram_permalink, impressions, clicks, spend_paise, ctr, last_synced_at, created_at, updated_at
		FROM meta_campaigns ORDER BY created_at DESC
	`)
	if err == nil {
		for crows.Next() {
			var id, mcID, maSet, maID, name, obj, status, curr, targetURL, igLink string
			var pid sql.NullString
			var budget, imp, clicks, spend int
			var ctr float64
			var lastSync sql.NullInt64
			var createdSec, updatedSec int64
			if err := crows.Scan(&id, &mcID, &maSet, &maID, &pid, &name, &obj, &status, &budget, &curr, &targetURL, &igLink, &imp, &clicks, &spend, &ctr, &lastSync, &createdSec, &updatedSec); err != nil {
				continue
			}
			var pidVal any = nil
			var pName, pSlug string
			if pid.Valid && pid.String != "" {
				pidVal = pid.String
				if pr, ok := prodMap[pid.String]; ok {
					pName = pr.Name
					pSlug = pr.Slug
				}
			}
			campaigns = append(campaigns, map[string]any{
				"id":                 id,
				"metaCampaignId":     mcID,
				"metaAdsetId":        maSet,
				"metaAdId":           maID,
				"productId":          pidVal,
				"name":               name,
				"objective":          obj,
				"status":             status,
				"dailyBudgetPaise":   budget,
				"currency":           curr,
				"targetUrl":          targetURL,
				"instagramPermalink": igLink,
				"impressions":        imp,
				"clicks":             clicks,
				"spendPaise":         spend,
				"ctr":                ctr,
				"lastSyncedAt":       db.NullUnixToISO(lastSync),
				"createdAt":          db.UnixToISO(createdSec),
				"updatedAt":          db.UnixToISO(updatedSec),
				"productName":        pName,
				"productSlug":        pSlug,
			})
		}
		crows.Close()
	}

	return posts, campaigns, nil
}
