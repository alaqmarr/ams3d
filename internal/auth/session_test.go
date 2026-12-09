package auth_test

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/sha512"
	"encoding/base64"
	"encoding/binary"
	"testing"
	"time"

	"ams3d/internal/auth"
)

func buildTestA256CBCHS512(t *testing.T, secret, salt, payloadJSON string) string {
	t.Helper()
	key, err := auth.DeriveNextAuthKey("A256CBC-HS512", secret, salt)
	if err != nil {
		t.Fatalf("derive key: %v", err)
	}
	macKey := key[:32]
	encKey := key[32:]

	prot := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"dir","enc":"A256CBC-HS512"}`))
	iv := []byte("0123456789abcdef")

	pad := aes.BlockSize - (len(payloadJSON) % aes.BlockSize)
	plain := make([]byte, len(payloadJSON)+pad)
	copy(plain, payloadJSON)
	for i := len(payloadJSON); i < len(plain); i++ {
		plain[i] = byte(pad)
	}

	block, err := aes.NewCipher(encKey)
	if err != nil {
		t.Fatalf("aes: %v", err)
	}
	ct := make([]byte, len(plain))
	cipher.NewCBCEncrypter(block, iv).CryptBlocks(ct, plain)

	var al [8]byte
	binary.BigEndian.PutUint64(al[:], uint64(len(prot))*8)
	mac := hmac.New(sha512.New, macKey)
	_, _ = mac.Write([]byte(prot))
	_, _ = mac.Write(iv)
	_, _ = mac.Write(ct)
	_, _ = mac.Write(al[:])
	tag := mac.Sum(nil)[:32]

	return prot + ".." +
		base64.RawURLEncoding.EncodeToString(iv) + "." +
		base64.RawURLEncoding.EncodeToString(ct) + "." +
		base64.RawURLEncoding.EncodeToString(tag)
}

func TestDecodeNextAuthJWE(t *testing.T) {
	secret := "test-auth-secret-32-chars-minimum!!"
	salt := "authjs.session-token"
	payload := `{"id":"usr-1","name":"Admin","email":"admin@example.com","role":"super_admin","exp":` +
		"9999999999" + `}`

	tok := buildTestA256CBCHS512(t, secret, salt, payload)
	sess, err := auth.DecodeJWE(tok, secret, salt)
	if err != nil {
		t.Fatalf("DecodeJWE failed: %v", err)
	}
	if sess.ID != "usr-1" || sess.Email != "admin@example.com" || sess.Role != "super_admin" {
		t.Fatalf("unexpected session: %+v", sess)
	}

	expiredPayload := `{"id":"usr-1","exp":` + "1000000" + `}`
	expiredTok := buildTestA256CBCHS512(t, secret, salt, expiredPayload)
	if _, err := auth.DecodeJWE(expiredTok, secret, salt); err == nil {
		t.Fatalf("expected expired token error at %v", time.Now())
	}
}
