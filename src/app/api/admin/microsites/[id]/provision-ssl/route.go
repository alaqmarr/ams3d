package route

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"

	"ams3d/internal/auth"
	"ams3d/internal/httpx"
	"ams3d/internal/microsites"
	"ams3d/internal/settings"
)

func POST(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	ms, err := microsites.GetByID(r.Context(), id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ms == nil {
		httpx.WriteError(w, http.StatusNotFound, "Hero page not found")
		return
	}

	cfg, _ := settings.GetSiteConfig(r.Context())
	rd := microsites.RootDomain(cfg.Seo.SiteUrl)
	host := microsites.PrimaryHost(ms, rd)

	report, _ := microsites.CheckDomainStatus(r.Context(), ms, cfg.Seo.SiteUrl)
	if report != nil && report.SslValid {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok":          true,
			"alreadyValid": true,
			"message":     fmt.Sprintf("SSL is already active for %s (%d days remaining).", host, report.SslDaysRemaining),
			"report":      report,
		})
		return
	}

	wildcardCmd := fmt.Sprintf("cd ~/ams3d && sudo ./deploy/setup-wildcard-ssl.sh --cloudflare")
	singleCmd := fmt.Sprintf("cd ~/ams3d && sudo ./deploy/setup-wildcard-ssl.sh --subdomain %s", ms.Subdomain)

	if strings.EqualFold(strings.TrimSpace(os.Getenv("ENABLE_AUTO_SSL")), "true") {
		cctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
		defer cancel()

		arg := "--subdomain"
		val := ms.Subdomain
		if ms.CustomDomain != "" {
			arg = "--domain"
			val = ms.CustomDomain
		}
		cmd := exec.CommandContext(cctx, "sudo", "-n", "./deploy/setup-wildcard-ssl.sh", arg, val)
		out, execErr := cmd.CombinedOutput()
		if execErr == nil {
			updatedRep, _ := microsites.CheckDomainStatus(r.Context(), ms, cfg.Seo.SiteUrl)
			httpx.WriteJSON(w, http.StatusOK, map[string]any{
				"ok":      true,
				"message": fmt.Sprintf("SSL certificate provisioned for %s.", host),
				"output":  string(out),
				"report":  updatedRep,
			})
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{
			"ok":          false,
			"message":     "Server automatic sudo SSL provisioning could not run directly. Run the command below via SSH once for wildcard auto-SSL across all subdomains.",
			"error":       execErr.Error() + " " + string(out),
			"wildcardCmd": wildcardCmd,
			"singleCmd":   singleCmd,
			"report":      report,
		})
		return
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"ok":          false,
		"message":     "DNS or wildcard SSL setup is needed on your server. Run the wildcard command once to auto-generate SSL for every hero subdomain.",
		"wildcardCmd": wildcardCmd,
		"singleCmd":   singleCmd,
		"report":      report,
	})
}
