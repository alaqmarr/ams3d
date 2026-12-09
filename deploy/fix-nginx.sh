#!/usr/bin/env bash
# ==============================================================================
# AMS 3D Printing — Multi-Site Nginx Diagnostic & SSL Repair Script
# Fixes HTTPS fallthrough to another vhost (e.g. port 3012) on shared Nginx VMs
# Usage:
#   sudo ./deploy/fix-nginx.sh          (repair vhost + print active Nginx map)
#   sudo ./deploy/fix-nginx.sh --ssl    (also issue Certbot SSL for ams4printing.com)
# ==============================================================================
set -euo pipefail

DOMAIN="${DOMAIN:-ams4printing.com}"
PORT="${PORT:-12222}"
SERVICE_NAME="ams3d"
VHOST_PATH="/etc/nginx/sites-available/${SERVICE_NAME}"
ISSUE_SSL=0

if [[ "${1:-}" == "--ssl" ]]; then
  ISSUE_SSL=1
fi

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Please run with sudo: sudo ./deploy/fix-nginx.sh [--ssl]"
  exit 1
fi

echo "==> Updating ${VHOST_PATH} (IPv4 + IPv6 HTTP -> 127.0.0.1:${PORT})..."
cat >"${VHOST_PATH}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} www.${DOMAIN} *.${DOMAIN};

    client_max_body_size 15M;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 60s;
    }
}
EOF

ln -sf "${VHOST_PATH}" "/etc/nginx/sites-enabled/${SERVICE_NAME}"
nginx -t
systemctl reload nginx

echo ""
echo "==> Active Nginx server_name & proxy_pass map:"
nginx -T 2>/dev/null | grep -E "server_name|listen |proxy_pass" | sed 's/^[[:space:]]*/  /' || true

if [[ "$ISSUE_SSL" -eq 1 ]]; then
  if ! command -v certbot >/dev/null 2>&1; then
    apt-get update -y
    apt-get install -y certbot python3-certbot-nginx
  fi
  certbot --nginx -d "${DOMAIN}" -d "www.${DOMAIN}" --redirect --non-interactive --agree-tos --register-unsafely-without-email || \
    certbot --nginx -d "${DOMAIN}" -d "www.${DOMAIN}" --redirect
  nginx -t && systemctl reload nginx
fi

echo ""
echo "==> Local Nginx routing check for Host: ${DOMAIN}"
curl -sI -H "Host: ${DOMAIN}" http://127.0.0.1/ | head -n 5 || true
echo ""
echo "Note: If https://${DOMAIN} was redirecting to another site (such as port 3012),"
echo "that happens whenever ${DOMAIN} is still HTTP-only on Nginx while another app owns port 443."
echo "Click 'Generate Free SSL' on your ams4printing.com card OR run: sudo ./deploy/fix-nginx.sh --ssl"
