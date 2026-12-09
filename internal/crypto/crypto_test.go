package crypto_test

import (
	"database/sql"
	"os"
	"path/filepath"
	"testing"

	"ams3d/internal/crypto"

	_ "modernc.org/sqlite"
)

func TestEncryptDecryptAndPasswordHash(t *testing.T) {
	cipher, err := crypto.EncryptSecret("super-secret-value-123")
	if err != nil {
		t.Fatalf("EncryptSecret error: %v", err)
	}
	plain, err := crypto.DecryptSecret(cipher)
	if err != nil {
		t.Fatalf("DecryptSecret error: %v", err)
	}
	if plain != "super-secret-value-123" {
		t.Fatalf("unexpected plain %q", plain)
	}

	hash, err := crypto.HashPassword("Str0ngPass!")
	if err != nil {
		t.Fatalf("HashPassword error: %v", err)
	}
	if !crypto.VerifyPassword("Str0ngPass!", hash) {
		t.Fatal("VerifyPassword failed for valid password")
	}
	if crypto.VerifyPassword("WrongPass", hash) {
		t.Fatal("VerifyPassword accepted invalid password")
	}
}

func TestDecryptExistingSqliteSecretsIfPresent(t *testing.T) {
	wd, _ := os.Getwd()
	root := filepath.Clean(filepath.Join(wd, "..", ".."))
	dbPath := filepath.Join(root, "data", "ams3d.db")
	if _, err := os.Stat(dbPath); err != nil {
		t.Skip("data/ams3d.db not present")
	}

	origWd := wd
	_ = os.Chdir(root)
	defer func() { _ = os.Chdir(origWd) }()

	conn, err := sql.Open("sqlite", "file:"+filepath.ToSlash(dbPath)+"?mode=ro")
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	defer conn.Close()

	rows, err := conn.Query(`SELECT key, encrypted_value FROM integration_secrets`)
	if err != nil {
		t.Fatalf("query secrets: %v", err)
	}
	defer rows.Close()

	for rows.Next() {
		var k, enc string
		if err := rows.Scan(&k, &enc); err != nil {
			t.Fatalf("scan: %v", err)
		}
		if _, err := crypto.DecryptSecret(enc); err != nil {
			t.Fatalf("failed to decrypt live SQLite secret %q (ENCRYPTION_KEY/AUTH_SECRET mismatch if .env not loaded in go test): %v", k, err)
		}
	}
}
