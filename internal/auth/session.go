package auth

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"database/sql"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"

	"ams3d/internal/crypto"
	"ams3d/internal/httpx"

	"golang.org/x/crypto/hkdf"
)

// Session represents an authenticated admin session decoded from NextAuth v5 JWE cookies.
type Session struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

type jweHeader struct {
	Alg string `json:"alg"`
	Enc string `json:"enc"`
	Kid string `json:"kid"`
}

type jwtClaims struct {
	ID    string `json:"id"`
	Sub   string `json:"sub"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
	Exp   int64  `json:"exp"`
}

var candidateCookieNames = []string{
	"__Secure-authjs.session-token",
	"authjs.session-token",
}

// DeriveNextAuthKey computes the HKDF-SHA256 encryption key matching @auth/core/jwt.js.
func DeriveNextAuthKey(enc, secret, salt string) ([]byte, error) {
	var length int
	switch enc {
	case "A256CBC-HS512":
		length = 64
	case "A256GCM":
		length = 32
	default:
		return nil, fmt.Errorf("unsupported JWE enc algorithm: %s", enc)
	}

	info := fmt.Sprintf("Auth.js Generated Encryption Key (%s)", salt)
	reader := hkdf.New(sha256.New, []byte(secret), []byte(salt), []byte(info))
	key := make([]byte, length)
	if _, err := io.ReadFull(reader, key); err != nil {
		return nil, err
	}
	return key, nil
}

// DecodeJWE decrypts and validates a NextAuth v5 JWE token using the given secret and salt.
func DecodeJWE(token, secret, salt string) (*Session, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 5 {
		return nil, errors.New("invalid compact JWE format")
	}

	protRaw := parts[0]
	protBytes, err := base64.RawURLEncoding.DecodeString(protRaw)
	if err != nil {
		return nil, err
	}
	var hdr jweHeader
	if err := json.Unmarshal(protBytes, &hdr); err != nil {
		return nil, err
	}
	if hdr.Alg != "dir" {
		return nil, fmt.Errorf("unsupported alg: %s", hdr.Alg)
	}

	key, err := DeriveNextAuthKey(hdr.Enc, secret, salt)
	if err != nil {
		return nil, err
	}

	iv, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return nil, err
	}
	ciphertext, err := base64.RawURLEncoding.DecodeString(parts[3])
	if err != nil {
		return nil, err
	}
	tag, err := base64.RawURLEncoding.DecodeString(parts[4])
	if err != nil {
		return nil, err
	}

	var plaintext []byte
	switch hdr.Enc {
	case "A256CBC-HS512":
		plaintext, err = decryptA256CBCHS512(key, []byte(protRaw), iv, ciphertext, tag)
	case "A256GCM":
		plaintext, err = decryptA256GCM(key, []byte(protRaw), iv, ciphertext, tag)
	default:
		return nil, errors.New("unsupported JWE encryption")
	}
	if err != nil {
		return nil, err
	}

	var claims jwtClaims
	if err := json.Unmarshal(plaintext, &claims); err != nil {
		return nil, err
	}

	const clockToleranceSec = 15
	if claims.Exp > 0 && time.Now().Unix() > claims.Exp+clockToleranceSec {
		return nil, errors.New("session token expired")
	}

	id := strings.TrimSpace(claims.ID)
	if id == "" {
		id = strings.TrimSpace(claims.Sub)
	}
	if id == "" {
		return nil, errors.New("missing user id in session token")
	}

	role := strings.TrimSpace(claims.Role)
	if role == "" {
		role = "admin"
	}

	return &Session{
		ID:    id,
		Name:  claims.Name,
		Email: claims.Email,
		Role:  role,
	}, nil
}

func decryptA256CBCHS512(key, aad, iv, ciphertext, tag []byte) ([]byte, error) {
	if len(key) != 64 || len(iv) != aes.BlockSize || len(ciphertext) == 0 || len(ciphertext)%aes.BlockSize != 0 || len(tag) != 32 {
		return nil, errors.New("invalid A256CBC-HS512 parameters")
	}

	macKey := key[:32]
	encKey := key[32:]

	var al [8]byte
	binary.BigEndian.PutUint64(al[:], uint64(len(aad))*8)

	mac := hmac.New(sha512.New, macKey)
	_, _ = mac.Write(aad)
	_, _ = mac.Write(iv)
	_, _ = mac.Write(ciphertext)
	_, _ = mac.Write(al[:])
	expected := mac.Sum(nil)[:32]
	if !hmac.Equal(expected, tag) {
		return nil, errors.New("invalid JWE authentication tag")
	}

	block, err := aes.NewCipher(encKey)
	if err != nil {
		return nil, err
	}
	out := make([]byte, len(ciphertext))
	cipher.NewCBCDecrypter(block, iv).CryptBlocks(out, ciphertext)
	return unpadPKCS7(out, aes.BlockSize)
}

func decryptA256GCM(key, aad, iv, ciphertext, tag []byte) ([]byte, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	combined := make([]byte, len(ciphertext)+len(tag))
	copy(combined, ciphertext)
	copy(combined[len(ciphertext):], tag)
	return gcm.Open(nil, iv, combined, aad)
}

func unpadPKCS7(b []byte, blockSize int) ([]byte, error) {
	if len(b) == 0 || len(b)%blockSize != 0 {
		return nil, errors.New("invalid PKCS7 block length")
	}
	pad := int(b[len(b)-1])
	if pad <= 0 || pad > blockSize || pad > len(b) {
		return nil, errors.New("invalid PKCS7 padding value")
	}
	for i := len(b) - pad; i < len(b); i++ {
		if int(b[i]) != pad {
			return nil, errors.New("invalid PKCS7 padding byte")
		}
	}
	return b[:len(b)-pad], nil
}

func extractSessionTokens(r *http.Request) []struct {
	name  string
	token string
} {
	var found []struct {
		name  string
		token string
	}

	cookies := r.Cookies()
	for _, baseName := range candidateCookieNames {
		if c, err := r.Cookie(baseName); err == nil && c.Value != "" {
			found = append(found, struct {
				name  string
				token string
			}{name: baseName, token: c.Value})
			continue
		}

		// Collect chunked session cookies (baseName.0, baseName.1, ...) matching @auth/core
		type chunk struct {
			idx int
			val string
		}
		var chunks []chunk
		prefix := baseName + "."
		for _, c := range cookies {
			if strings.HasPrefix(c.Name, prefix) {
				idxStr := strings.TrimPrefix(c.Name, prefix)
				if idx, err := strconv.Atoi(idxStr); err == nil {
					chunks = append(chunks, chunk{idx: idx, val: c.Value})
				}
			}
		}
		if len(chunks) > 0 {
			sort.Slice(chunks, func(i, j int) bool { return chunks[i].idx < chunks[j].idx })
			var sb strings.Builder
			for _, ch := range chunks {
				sb.WriteString(ch.val)
			}
			if sb.Len() > 0 {
				found = append(found, struct {
					name  string
					token string
				}{name: baseName, token: sb.String()})
			}
		}
	}

	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		rawTok := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		if decoded, err := url.PathUnescape(rawTok); err == nil && decoded != "" {
			for _, baseName := range candidateCookieNames {
				found = append(found, struct {
					name  string
					token string
				}{name: baseName, token: decoded})
			}
		}
	}

	return found
}

// GetSession returns the verified admin session from cookies or Authorization header, or nil.
func GetSession(r *http.Request) (*Session, error) {
	tokens := extractSessionTokens(r)
	if len(tokens) == 0 {
		return nil, errors.New("missing session cookie")
	}

	secret := crypto.GetAuthSecret()
	for _, item := range tokens {
		if sess, err := DecodeJWE(item.token, secret, item.name); err == nil {
			return sess, nil
		}
	}
	return nil, errors.New("invalid or expired session token")
}

// RequireAdmin verifies an authenticated admin session or sends 401 Unauthorized.
func RequireAdmin(w http.ResponseWriter, r *http.Request) (*Session, bool) {
	sess, err := GetSession(r)
	if err != nil || sess == nil || sess.ID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return nil, false
	}
	return sess, true
}

// HasAnyAdmin reports whether at least one admin user exists in SQLite.
func HasAnyAdmin(db *sql.DB) bool {
	var id string
	err := db.QueryRow(`SELECT id FROM users LIMIT 1`).Scan(&id)
	return err == nil && id != ""
}
