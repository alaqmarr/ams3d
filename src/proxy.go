package proxy

import (
	"net/http"
	"net/url"
	"strings"

	"ams3d/internal/auth"
	"ams3d/internal/microsites"
	"ams3d/internal/settings"
	"nextjs.org/go/proxy"
)

func shouldBypassProxy(path string) bool {
	if strings.HasPrefix(path, "/_next/") ||
		strings.HasPrefix(path, "/api/") ||
		strings.HasPrefix(path, "/brand/") ||
		strings.HasPrefix(path, "/showcase/") ||
		strings.HasPrefix(path, "/icons/") {
		return true
	}
	switch path {
	case "/favicon.ico", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/llms.txt":
		return true
	}
	return false
}

func Proxy(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path
	if shouldBypassProxy(path) {
		proxy.Next(w)
		return
	}

	if strings.HasPrefix(path, "/admin") && path != "/admin/login" {
		if sess, err := auth.GetSession(r); err != nil || sess == nil || sess.ID == "" {
			loginURL := "/admin/login?callbackUrl=" + url.QueryEscape(path)
			http.Redirect(w, r, loginURL, http.StatusTemporaryRedirect)
			return
		}
		proxy.Next(w)
		return
	}

	rawHost := r.Header.Get("X-Forwarded-Host")
	if strings.TrimSpace(rawHost) == "" {
		rawHost = r.Host
	}
	host := microsites.StripHostPort(rawHost)

	if host != "" && host != "localhost" && host != "127.0.0.1" {
		cfg, _ := settings.GetSiteConfig(r.Context())
		if ms, err := microsites.LookupByHost(r.Context(), host, cfg.Seo.SiteUrl); err == nil && ms != nil {
			w.Header().Set("X-AMS3D-Microsite", ms.Subdomain)

			headers := r.Header.Clone()
			headers.Set("Host", r.Host)
			headers.Set("x-ams3d-microsite", ms.Subdomain)
			headers.Set("x-ams3d-microsite-id", ms.ID)
			headers.Set("x-ams3d-host", host)

			if path == "/" || path == "" {
				proxy.Rewrite(w, "/p/"+ms.Subdomain, proxy.WithRequestHeaders(headers))
				return
			}
			if path == "/opengraph-image" || path == "/twitter-image" {
				proxy.Rewrite(w, "/p/"+ms.Subdomain+"/opengraph-image", proxy.WithRequestHeaders(headers))
				return
			}
			proxy.Next(w, proxy.WithRequestHeaders(headers))
			return
		}
	}

	proxy.Next(w)
}
