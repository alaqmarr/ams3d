package route

import (
	"io"
	"net/http"
	"path/filepath"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/db"
	"ams3d/internal/httpx"
	"ams3d/internal/storage"
)

var allowedAdminExts = map[string]bool{
	".png":  true,
	".jpg":  true,
	".jpeg": true,
	".webp": true,
	".svg":  true,
	".gif":  true,
	".avif": true,
	".ico":  true,
	".pdf":  true,
	".stl":  true,
	".3mf":  true,
}

const maxAdminUploadBytes = 15 << 20

func GET(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	conn, err := db.GetDB()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rows, err := conn.Query(`SELECT id, key, url, filename, mime_type, size_bytes, provider, created_at FROM media_assets ORDER BY created_at DESC LIMIT 200`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	assets := make([]map[string]any, 0)
	for rows.Next() {
		var id, key, u, fname, mime, prov string
		var sizeB, cSec int64
		if rows.Scan(&id, &key, &u, &fname, &mime, &sizeB, &prov, &cSec) == nil {
			assets = append(assets, map[string]any{
				"id": id, "key": key, "url": u, "filename": fname,
				"mimeType": mime, "sizeBytes": sizeB, "provider": prov,
				"createdAt": db.UnixToISO(cSec),
			})
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"assets": assets})
}

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxAdminUploadBytes+(1<<20))
	if err := r.ParseMultipartForm(4 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Upload failed")
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			_ = r.MultipartForm.RemoveAll()
		}
	}()

	file, hdr, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "No file selected")
		return
	}
	defer file.Close()

	if hdr.Size > maxAdminUploadBytes {
		httpx.WriteError(w, http.StatusBadRequest, "File exceeds 15 MB limit.")
		return
	}

	ext := strings.ToLower(filepath.Ext(hdr.Filename))
	if !allowedAdminExts[ext] {
		httpx.WriteError(w, http.StatusBadRequest, "Unsupported file format.")
		return
	}

	folder := strings.TrimSpace(r.FormValue("folder"))
	if folder == "" {
		folder = "studio"
	}

	buf, err := io.ReadAll(io.LimitReader(file, maxAdminUploadBytes+1))
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Upload failed")
		return
	}
	if len(buf) > maxAdminUploadBytes {
		httpx.WriteError(w, http.StatusBadRequest, "File exceeds 15 MB limit.")
		return
	}

	mimeType := hdr.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}

	asset, err := storage.UploadAsset(buf, hdr.Filename, mimeType, folder)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"asset": asset})
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Missing asset id")
		return
	}
	ok, err := storage.DeleteAsset(id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if !ok {
		httpx.WriteError(w, http.StatusNotFound, "Asset not found")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"ok": true})
}
