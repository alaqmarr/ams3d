package storage

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"ams3d/internal/crypto"
	"ams3d/internal/db"

	"github.com/google/uuid"
)

const r2SecretKey = "r2_credentials"

var (
	reSafeExt    = regexp.MustCompile(`[^a-z0-9.]`)
	reSafeBase   = regexp.MustCompile(`[^a-z0-9-_]+`)
	reTrimDashes = regexp.MustCompile(`^-+|-+$`)
	reSafeFolder = regexp.MustCompile(`[^a-zA-Z0-9-_/]`)
)

// R2Credentials matches R2Credentials in src/lib/storage.ts.
type R2Credentials struct {
	AccountId       string `json:"accountId"`
	AccessKeyId     string `json:"accessKeyId"`
	SecretAccessKey string `json:"secretAccessKey"`
	BucketName      string `json:"bucketName"`
	PublicUrl       string `json:"publicUrl"`
}

// MaskedR2Status matches getMaskedR2Status() in src/lib/storage.ts.
type MaskedR2Status struct {
	Configured      bool   `json:"configured"`
	Provider        string `json:"provider"`
	AccountId       string `json:"accountId"`
	AccessKeyId     string `json:"accessKeyId"`
	SecretAccessKey string `json:"secretAccessKey"`
	BucketName      string `json:"bucketName"`
	PublicUrl       string `json:"publicUrl"`
}

// UploadedAsset matches uploadAsset() response in src/lib/storage.ts.
type UploadedAsset struct {
	ID        string `json:"id"`
	Key       string `json:"key"`
	URL       string `json:"url"`
	Filename  string `json:"filename"`
	MimeType  string `json:"mimeType"`
	SizeBytes int64  `json:"sizeBytes"`
	Provider  string `json:"provider"`
}

// GetR2Credentials resolves encrypted DB R2 credentials with env fallback.
func GetR2Credentials() *R2Credentials {
	if conn, err := db.GetDB(); err == nil {
		var enc string
		if err := conn.QueryRow(`SELECT encrypted_value FROM integration_secrets WHERE key = ?`, r2SecretKey).Scan(&enc); err == nil && enc != "" {
			if dec, err := crypto.DecryptSecret(enc); err == nil {
				var parsed R2Credentials
				if err := json.Unmarshal([]byte(dec), &parsed); err == nil {
					if parsed.AccountId != "" && parsed.AccessKeyId != "" && parsed.SecretAccessKey != "" && parsed.BucketName != "" && parsed.PublicUrl != "" {
						return &R2Credentials{
							AccountId:       strings.TrimSpace(parsed.AccountId),
							AccessKeyId:     strings.TrimSpace(parsed.AccessKeyId),
							SecretAccessKey: strings.TrimSpace(parsed.SecretAccessKey),
							BucketName:      strings.TrimSpace(parsed.BucketName),
							PublicUrl:       strings.TrimRight(strings.TrimSpace(parsed.PublicUrl), "/"),
						}
					}
				}
			}
		}
	}

	acc := strings.TrimSpace(os.Getenv("R2_ACCOUNT_ID"))
	ak := strings.TrimSpace(os.Getenv("R2_ACCESS_KEY_ID"))
	sk := strings.TrimSpace(os.Getenv("R2_SECRET_ACCESS_KEY"))
	b := strings.TrimSpace(os.Getenv("R2_BUCKET_NAME"))
	pub := strings.TrimRight(strings.TrimSpace(os.Getenv("R2_PUBLIC_URL")), "/")
	if acc != "" && ak != "" && sk != "" && b != "" && pub != "" {
		return &R2Credentials{
			AccountId:       acc,
			AccessKeyId:     ak,
			SecretAccessKey: sk,
			BucketName:      b,
			PublicUrl:       pub,
		}
	}
	return nil
}

// GetMaskedR2Status returns masked status matching src/lib/storage.ts.
func GetMaskedR2Status() MaskedR2Status {
	creds := GetR2Credentials()
	if creds == nil {
		return MaskedR2Status{Configured: false, Provider: "local"}
	}
	return MaskedR2Status{
		Configured:      true,
		Provider:        "r2",
		AccountId:       crypto.MaskSecret(creds.AccountId),
		AccessKeyId:     crypto.MaskSecret(creds.AccessKeyId),
		SecretAccessKey: crypto.MaskSecret(creds.SecretAccessKey),
		BucketName:      creds.BucketName,
		PublicUrl:       creds.PublicUrl,
	}
}

// SaveR2Credentials encrypts and persists R2 config in SQLite.
func SaveR2Credentials(input R2Credentials) error {
	existing := GetR2Credentials()
	resolveField := func(nextVal, prevVal string) string {
		if strings.Contains(nextVal, "•") && prevVal != "" {
			return prevVal
		}
		return strings.TrimSpace(nextVal)
	}
	var prevAcc, prevAk, prevSk string
	if existing != nil {
		prevAcc = existing.AccountId
		prevAk = existing.AccessKeyId
		prevSk = existing.SecretAccessKey
	}

	merged := R2Credentials{
		AccountId:       resolveField(input.AccountId, prevAcc),
		AccessKeyId:     resolveField(input.AccessKeyId, prevAk),
		SecretAccessKey: resolveField(input.SecretAccessKey, prevSk),
		BucketName:      strings.TrimSpace(input.BucketName),
		PublicUrl:       strings.TrimRight(strings.TrimSpace(input.PublicUrl), "/"),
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
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO integration_secrets (key, encrypted_value, updated_at)
		VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at
	`, r2SecretKey, enc, now)
	return err
}

// ClearR2Credentials deletes stored R2 credentials.
func ClearR2Credentials() error {
	conn, err := db.GetDB()
	if err != nil {
		return err
	}
	_, err = conn.Exec(`DELETE FROM integration_secrets WHERE key = ?`, r2SecretKey)
	return err
}

func hmacSHA256(key []byte, data string) []byte {
	mac := hmac.New(sha256.New, key)
	_, _ = mac.Write([]byte(data))
	return mac.Sum(nil)
}

func sha256Hex(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func encodeS3Path(p string) string {
	parts := strings.Split(p, "/")
	for i, seg := range parts {
		// Standard AWS URI path encoding keeps - _ . ~ unescaped
		var b strings.Builder
		for _, c := range []byte(seg) {
			if (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' || c == '~' {
				b.WriteByte(c)
			} else {
				fmt.Fprintf(&b, "%%%02X", c)
			}
		}
		parts[i] = b.String()
	}
	return strings.Join(parts, "/")
}

// s3SignedRequest issues an AWS SigV4 signed request against Cloudflare R2 path-style endpoints.
func s3SignedRequest(creds *R2Credentials, method, objectKey string, body []byte, contentType string) (*http.Response, error) {
	host := fmt.Sprintf("%s.r2.cloudflarestorage.com", creds.AccountId)
	canonicalPath := "/" + encodeS3Path(creds.BucketName)
	if objectKey != "" {
		canonicalPath += "/" + encodeS3Path(strings.TrimLeft(objectKey, "/"))
	}
	endpoint := "https://" + host + canonicalPath

	var bodyReader io.Reader
	if body != nil {
		bodyReader = bytes.NewReader(body)
	}
	req, err := http.NewRequest(method, endpoint, bodyReader)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	amzDate := now.Format("20060102T150405Z")
	dateStamp := now.Format("20060102")
	payloadHash := sha256Hex(body)

	req.Host = host
	req.Header.Set("Host", host)
	req.Header.Set("X-Amz-Date", amzDate)
	req.Header.Set("X-Amz-Content-Sha256", payloadHash)
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}

	signHeaders := map[string]string{
		"host":                 host,
		"x-amz-content-sha256": payloadHash,
		"x-amz-date":           amzDate,
	}
	if contentType != "" {
		signHeaders["content-type"] = contentType
	}

	keys := make([]string, 0, len(signHeaders))
	for k := range signHeaders {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	var canonHeaders strings.Builder
	for _, k := range keys {
		canonHeaders.WriteString(k)
		canonHeaders.WriteByte(':')
		canonHeaders.WriteString(strings.TrimSpace(signHeaders[k]))
		canonHeaders.WriteByte('\n')
	}
	signedHeaders := strings.Join(keys, ";")

	canonicalReq := strings.Join([]string{
		method,
		canonicalPath,
		"",
		canonHeaders.String(),
		signedHeaders,
		payloadHash,
	}, "\n")

	scope := dateStamp + "/auto/s3/aws4_request"
	stringToSign := strings.Join([]string{
		"AWS4-HMAC-SHA256",
		amzDate,
		scope,
		sha256Hex([]byte(canonicalReq)),
	}, "\n")

	kDate := hmacSHA256([]byte("AWS4"+creds.SecretAccessKey), dateStamp)
	kRegion := hmacSHA256(kDate, "auto")
	kService := hmacSHA256(kRegion, "s3")
	kSigning := hmacSHA256(kService, "aws4_request")
	signature := hex.EncodeToString(hmacSHA256(kSigning, stringToSign))

	authHeader := fmt.Sprintf("AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s",
		creds.AccessKeyId, scope, signedHeaders, signature)
	req.Header.Set("Authorization", authHeader)

	client := &http.Client{Timeout: 25 * time.Second}
	return client.Do(req)
}

// TestR2Connection sends a signed HEAD request to verify Cloudflare R2 access.
func TestR2Connection() (bool, string) {
	creds := GetR2Credentials()
	if creds == nil {
		return false, "R2 credentials are not configured yet. Using local fallback storage."
	}

	resp, err := s3SignedRequest(creds, http.MethodHead, "", nil, "")
	if err != nil {
		return false, fmt.Sprintf("R2 connection check failed: %s", err.Error())
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return false, fmt.Sprintf("R2 connection check failed: HTTP %d", resp.StatusCode)
	}
	return true, fmt.Sprintf("Connected cleanly to Cloudflare R2 bucket %q.", creds.BucketName)
}

func sanitizeFilename(filename string) string {
	origExt := strings.ToLower(filepath.Ext(filename))
	ext := reSafeExt.ReplaceAllString(origExt, "")
	if ext == "" {
		ext = ".bin"
	}
	baseRaw := strings.TrimSuffix(filepath.Base(filename), filepath.Ext(filename))
	base := strings.ToLower(baseRaw)
	base = reSafeBase.ReplaceAllString(base, "-")
	base = reTrimDashes.ReplaceAllString(base, "")
	if len(base) > 48 {
		base = strings.TrimRight(base[:48], "-")
	}
	if base == "" {
		base = "asset"
	}
	return fmt.Sprintf("%s-%s%s", base, crypto.RandomHex(4), ext)
}

// UploadAsset saves bytes to R2 (when configured) or ./data/uploads and records metadata in SQLite.
func UploadAsset(buf []byte, filename, mimeType, folder string) (*UploadedAsset, error) {
	safeName := sanitizeFilename(filename)
	if folder == "" {
		folder = "uploads"
	}
	folder = reSafeFolder.ReplaceAllString(folder, "")
	folder = strings.Trim(folder, "/")
	if folder == "" {
		folder = "uploads"
	}
	key := folder + "/" + safeName
	url := "/api/uploads/" + key
	provider := "local"

	if creds := GetR2Credentials(); creds != nil {
		resp, err := s3SignedRequest(creds, http.MethodPut, key, buf, mimeType)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			errBody, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
			return nil, fmt.Errorf("R2 upload failed (HTTP %d): %s", resp.StatusCode, strings.TrimSpace(string(errBody)))
		}
		url = creds.PublicUrl + "/" + key
		provider = "r2"
	} else {
		wd, _ := os.Getwd()
		uploadRoot := filepath.Join(wd, "data", "uploads")
		destPath := filepath.Clean(filepath.Join(uploadRoot, filepath.FromSlash(key)))
		if !strings.HasPrefix(destPath, uploadRoot+string(os.PathSeparator)) && destPath != uploadRoot {
			return nil, errors.New("invalid upload destination path")
		}
		if err := os.MkdirAll(filepath.Dir(destPath), 0o755); err != nil {
			return nil, err
		}
		if err := os.WriteFile(destPath, buf, 0o644); err != nil {
			return nil, err
		}
	}

	conn, err := db.GetDB()
	if err != nil {
		return nil, err
	}
	id := uuid.NewString()
	now := time.Now().Unix()
	_, err = conn.Exec(`
		INSERT INTO media_assets (id, key, url, filename, mime_type, size_bytes, provider, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`, id, key, url, filename, mimeType, int64(len(buf)), provider, now)
	if err != nil {
		return nil, err
	}

	return &UploadedAsset{
		ID:        id,
		Key:       key,
		URL:       url,
		Filename:  filename,
		MimeType:  mimeType,
		SizeBytes: int64(len(buf)),
		Provider:  provider,
	}, nil
}

// DeleteAsset removes a stored file from R2 or disk and deletes its media_assets record.
func DeleteAsset(id string) (bool, error) {
	conn, err := db.GetDB()
	if err != nil {
		return false, err
	}
	var key, provider string
	err = conn.QueryRow(`SELECT key, provider FROM media_assets WHERE id = ?`, id).Scan(&key, &provider)
	if err != nil {
		return false, nil
	}

	if provider == "r2" {
		if creds := GetR2Credentials(); creds != nil {
			if resp, err := s3SignedRequest(creds, http.MethodDelete, key, nil, ""); err == nil {
				_ = resp.Body.Close()
			}
		}
	} else {
		wd, _ := os.Getwd()
		uploadRoot := filepath.Join(wd, "data", "uploads")
		targetPath := filepath.Clean(filepath.Join(uploadRoot, filepath.FromSlash(key)))
		if strings.HasPrefix(targetPath, uploadRoot+string(os.PathSeparator)) {
			_ = os.Remove(targetPath)
		}
	}

	_, err = conn.Exec(`DELETE FROM media_assets WHERE id = ?`, id)
	return err == nil, err
}
