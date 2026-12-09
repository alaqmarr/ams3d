package route

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"ams3d/internal/httpx"
)

var mimeMap = map[string]string{
	".png":  "image/png",
	".jpg":  "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif":  "image/gif",
	".svg":  "image/svg+xml",
	".pdf":  "application/pdf",
	".stl":  "model/stl",
	".3mf":  "model/3mf",
	".obj":  "text/plain",
}

func GET(w http.ResponseWriter, r *http.Request) {
	segments := ParamValues(r, "key")
	if len(segments) == 0 {
		httpx.WriteError(w, http.StatusNotFound, "Not found")
		return
	}
	for _, seg := range segments {
		if seg == "" || seg == "." || seg == ".." || strings.Contains(seg, "/") || strings.Contains(seg, `\`) {
			httpx.WriteError(w, http.StatusNotFound, "File not found")
			return
		}
	}

	wd, _ := os.Getwd()
	uploadRoot := filepath.Join(wd, "data", "uploads")
	target := filepath.Clean(filepath.Join(append([]string{uploadRoot}, segments...)...))
	if !strings.HasPrefix(target, uploadRoot+string(os.PathSeparator)) {
		httpx.WriteError(w, http.StatusNotFound, "File not found")
		return
	}

	info, err := os.Stat(target)
	if err != nil || info.IsDir() {
		httpx.WriteError(w, http.StatusNotFound, "File not found")
		return
	}

	ext := strings.ToLower(filepath.Ext(target))
	ct, ok := mimeMap[ext]
	if !ok {
		ct = "application/octet-stream"
	}
	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeFile(w, r, target)
}
