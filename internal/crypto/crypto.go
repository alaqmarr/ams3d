package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"golang.org/x/crypto/scrypt"
)

var (
	masterKeyMu sync.Mutex
	cachedKey   []byte
)

// GetMasterKey resolves the 32-byte AES master key identically to src/lib/crypto.ts.
func GetMasterKey() []byte {
	masterKeyMu.Lock()
	defer masterKeyMu.Unlock()

	if len(cachedKey) == 32 {
		return cachedKey
	}

	envKey := os.Getenv("ENCRYPTION_KEY")
	if envKey == "" {
		envKey = os.Getenv("AUTH_SECRET")
	}
	if len(envKey) >= 16 {
		sum := sha256.Sum256([]byte(envKey))
		cachedKey = sum[:]
		return cachedKey
	}

	wd, _ := os.Getwd()
	dataDir := filepath.Join(wd, "data")
	_ = os.MkdirAll(dataDir, 0o755)
	keyFile := filepath.Join(dataDir, ".secret.key")

	if rawBytes, err := os.ReadFile(keyFile); err == nil {
		raw := strings.TrimSpace(string(rawBytes))
		if len(raw) >= 32 {
			sum := sha256.Sum256([]byte(raw))
			cachedKey = sum[:]
			return cachedKey
		}
	}

	buf := make([]byte, 32)
	_, _ = rand.Read(buf)
	generated := hex.EncodeToString(buf)
	_ = os.WriteFile(keyFile, []byte(generated), 0o600)
	sum := sha256.Sum256([]byte(generated))
	cachedKey = sum[:]
	return cachedKey
}

// GetAuthSecret matches getAuthSecret() in src/lib/crypto.ts.
func GetAuthSecret() string {
	if s := os.Getenv("AUTH_SECRET"); len(s) >= 16 {
		return s
	}
	return hex.EncodeToString(GetMasterKey())
}

// EncryptSecret encrypts plaintext with AES-256-GCM formatted as ivHex:tagHex:ciphertextHex.
func EncryptSecret(plaintext string) (string, error) {
	key := GetMasterKey()
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	iv := make([]byte, 12)
	if _, err := rand.Read(iv); err != nil {
		return "", err
	}

	sealed := gcm.Seal(nil, iv, []byte(plaintext), nil)
	tagStart := len(sealed) - gcm.Overhead()
	cipherBytes := sealed[:tagStart]
	tagBytes := sealed[tagStart:]

	return fmt.Sprintf("%s:%s:%s",
		hex.EncodeToString(iv),
		hex.EncodeToString(tagBytes),
		hex.EncodeToString(cipherBytes),
	), nil
}

func decryptWithKey(key, iv, tag, data []byte) (string, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	combined := make([]byte, len(data)+len(tag))
	copy(combined, data)
	copy(combined[len(data):], tag)

	plain, err := gcm.Open(nil, iv, combined, nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

// DecryptSecret decrypts an ivHex:tagHex:ciphertextHex secret created by Node or Go.
func DecryptSecret(ciphertext string) (string, error) {
	parts := strings.Split(ciphertext, ":")
	if len(parts) != 3 {
		return "", errors.New("invalid encrypted secret format")
	}

	iv, err := hex.DecodeString(parts[0])
	if err != nil {
		return "", err
	}
	tag, err := hex.DecodeString(parts[1])
	if err != nil {
		return "", err
	}
	data, err := hex.DecodeString(parts[2])
	if err != nil {
		return "", err
	}

	if plain, err := decryptWithKey(GetMasterKey(), iv, tag, data); err == nil {
		return plain, nil
	} else {
		// Fallback for rows encrypted with APP_ENCRYPTION_KEY or AUTH_SECRET directly
		for _, envName := range []string{"APP_ENCRYPTION_KEY", "AUTH_SECRET"} {
			if alt := os.Getenv(envName); len(alt) >= 16 {
				sum := sha256.Sum256([]byte(alt))
				if plain2, err2 := decryptWithKey(sum[:], iv, tag, data); err2 == nil {
					return plain2, nil
				}
			}
		}
		return "", err
	}
}

// HashPassword generates a scrypt hash byte-compatible with Node's crypto.scryptSync(pw, salt, 64).
func HashPassword(password string) (string, error) {
	saltBytes := make([]byte, 16)
	if _, err := rand.Read(saltBytes); err != nil {
		return "", err
	}
	saltHex := hex.EncodeToString(saltBytes)
	derived, err := scrypt.Key([]byte(password), []byte(saltHex), 16384, 8, 1, 64)
	if err != nil {
		return "", err
	}
	return saltHex + ":" + hex.EncodeToString(derived), nil
}

// VerifyPassword compares password against a saltHex:derivedHex hash created in Node or Go.
func VerifyPassword(password, storedHash string) bool {
	parts := strings.Split(storedHash, ":")
	if len(parts) != 2 {
		return false
	}
	saltHex, keyHex := parts[0], parts[1]
	storedBytes, err := hex.DecodeString(keyHex)
	if err != nil || len(storedBytes) == 0 {
		return false
	}
	derived, err := scrypt.Key([]byte(password), []byte(saltHex), 16384, 8, 1, len(storedBytes))
	if err != nil || len(derived) != len(storedBytes) {
		return false
	}
	return subtle.ConstantTimeCompare(derived, storedBytes) == 1
}

// MaskSecret masks sensitive credentials identically to src/lib/crypto.ts.
func MaskSecret(value string) string {
	if value == "" {
		return ""
	}
	runes := []rune(value)
	if len(runes) <= 6 {
		return "••••••"
	}
	return string(runes[:3]) + "••••••" + string(runes[len(runes)-3:])
}

// SHA256Lower hashes trimmed lowercase input for Meta CAPI user fields.
func SHA256Lower(value string) string {
	sum := sha256.Sum256([]byte(strings.ToLower(strings.TrimSpace(value))))
	return hex.EncodeToString(sum[:])
}

// RandomHex generates n random bytes encoded as lowercase hex.
func RandomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
