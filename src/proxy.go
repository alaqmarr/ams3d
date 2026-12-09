package proxy

import (
	"net/http"
	"net/url"
	"strings"

	"ams3d/internal/auth"
	"nextjs.org/go/proxy"
)

var Config = proxy.Config{
	Matcher: []proxy.Matcher{
		{Source: "/admin/:path*"},
	},
}

func Proxy(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path
	if strings.HasPrefix(path, "/admin") && path != "/admin/login" {
		if sess, err := auth.GetSession(r); err != nil || sess == nil || sess.ID == "" {
			loginURL := "/admin/login?callbackUrl=" + url.QueryEscape(path)
			http.Redirect(w, r, loginURL, http.StatusTemporaryRedirect)
			return
		}
	}
	proxy.Next(w)
}
