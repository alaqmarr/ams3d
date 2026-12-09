package route

import (
	"io"
	"net/http"
	"path/filepath"
	"strings"

	"ams3d/internal/cache"
	"ams3d/internal/httpx"
	"ams3d/internal/storage"
)

var allowedPublicExts = map[string]bool{
	".png":  true,
	".jpg":  true,
	".jpeg": true,
	".webp": true,
	".svg":  true,
	".pdf":  true,
	".stl":  true,
	".3mf":  true,
	".obj":  true,
}

const maxPublicUploadBytes = 10 << 20

func POST(w http.ResponseWriter, r *http.Request) {
	ip := httpx.ClientIP(r)
	allowed, _ := cache.RateLimitCheck(r.Context(), "pub-upload:"+ip, 15, 300)
	if !allowed {
		httpx.WriteError(w, http.StatusTooManyRequests, "Upload rate limit reached. Please try again in a few minutes.")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxPublicUploadBytes+(1<<20))
	if err := r.ParseMultipartForm(4 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Failed to parse uploaded file.")
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			_ = r.MultipartForm.RemoveAll()
		}
	}()

	file, hdr, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "No file provided")
		return
	}
	defer file.Close()

	if hdr.Size > maxPublicUploadBytes {
		httpx.WriteError(w, http.StatusBadRequest, "File exceeds 10 MB limit.")
		return
	}

	ext := strings.ToLower(filepath.Ext(hdr.Filename))
	if !allowedPublicExts[ext] {
		httpx.WriteError(w, http.StatusBadRequest, "Unsupported file type. Upload PNG, JPG, WEBP, SVG, PDF, STL, OBJ, or 3MF.")
		return
	}

	buf, err := io.ReadAll(io.LimitReader(file, maxPublicUploadBytes+1))
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Failed to read uploaded file.")
		return
	}
	if len(buf) > maxPublicUploadBytes {
		httpx.WriteError(w, http.StatusBadRequest, "File exceeds 10 MB limit.")
		return
	}

	mimeType := hdr.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}

	uploaded, err := storage.UploadAsset(buf, hdr.Filename, mimeType, "customer-refs")
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"asset": uploaded})
}
