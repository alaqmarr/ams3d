#!/usr/bin/env bash
# ==============================================================================
# AMS 3D Printing — Wildcard Subdomain Nginx & Auto-SSL Setup Script
# Supports automatic wildcard SSL (*.ams4printing.com) and per-subdomain SSL.
#
# Usage:
#   sudo ./deploy/setup-wildcard-ssl.sh --cloudflare
#     (Recommended: auto-issuance + auto-renewal for ams4printing.com & *.ams4printing.com via Cloudflare DNS API)
#
#   sudo ./deploy/setup-wildcard-ssl.sh --manual-dns
#     (Any DNS provider: interactive DNS-01 TXT verification for *.ams4printing.com)
#
#   sudo ./deploy/setup-wildcard-ssl.sh --subdomain fmb
#     (Single subdomain HTTP-01 SSL without DNS API credentials, e.g. fmb.ams4printing.com)
# ==============================================================================
set -euo pipefail

DOMAIN="${DOMAIN:-ams4printing.com}"
PORT="${PORT:-12222}"
VHOST_PATH="/etc/nginx/sites-available/ams3d"
CF_CRED_FILE="/etc/letsencrypt/cloudflare.ini"
MODE=""
SUB_ARG=""
CUSTOM_DOM=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --cloudflare)
      MODE="cloudflare"
      shift
      ;;
    --manual-dns)
      MODE="manual"
      shift
      ;;
    --subdomain)
      MODE="single"
      SUB_ARG="${2:-}"
      shift 2
      ;;
    --domain)
      MODE="domain"
      CUSTOM_DOM="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

if [[ -z "${MODE}" ]]; then
  echo "Usage: sudo $0 [--cloudflare | --manual-dns | --subdomain <name> | --domain <host>]"
  exit 1
fi

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Please run as root with sudo."
  exit 1
fi

if ! command -v certbot >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y certbot python3-certbot-nginx
fi

write_nginx_https() {
  local cert_dir="$1"
  local extra_names="${2:-}"
  cat >"${VHOST_PATH}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} www.${DOMAIN} *.${DOMAIN} ${extra_names};
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${DOMAIN} www.${DOMAIN} *.${DOMAIN} ${extra_names};

    ssl_certificate /etc/letsencrypt/live/${cert_dir}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${cert_dir}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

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
  ln -sf "${VHOST_PATH}" "/etc/nginx/sites-enabled/ams3d"
  nginx -t
  systemctl reload nginx
}

ensure_certbot_options() {
  if [[ ! -f /etc/letsencrypt/options-ssl-nginx.conf ]] || [[ ! -f /etc/letsencrypt/ssl-dhparams.pem ]]; then
    mkdir -p /etc/letsencrypt
    curl -fsSL https://raw.githubusercontent.com/certbot/certbot/master/certbot-nginx/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf -o /etc/letsencrypt/options-ssl-nginx.conf || true
    if [[ ! -f /etc/letsencrypt/ssl-dhparams.pem ]]; then
      openssl dhparam -out /etc/letsencrypt/ssl-dhparams.pem 2048
    fi
  fi
}

case "${MODE}" in
  cloudflare)
    if ! dpkg -s python3-certbot-dns-cloudflare >/dev/null 2>&1; then
      apt-get update -y
      apt-get install -y python3-certbot-dns-cloudflare
    fi
    if [[ ! -f "${CF_CRED_FILE}" ]]; then
      TOKEN="${CF_API_TOKEN:-}"
      if [[ -z "${TOKEN}" ]]; then
        read -rsp "Enter Cloudflare DNS API Token (Zone:DNS:Edit): " TOKEN
        echo ""
      fi
      if [[ -z "${TOKEN}" ]]; then
        echo "Cloudflare API token is required."
        exit 1
      fi
      mkdir -p /etc/letsencrypt
      cat >"${CF_CRED_FILE}" <<EOF
dns_cloudflare_api_token = ${TOKEN}
EOF
      chmod 600 "${CF_CRED_FILE}"
    fi

    certbot certonly \
      --dns-cloudflare \
      --dns-cloudflare-credentials "${CF_CRED_FILE}" \
      --dns-cloudflare-propagation-seconds 20 \
      -d "${DOMAIN}" \
      -d "*.${DOMAIN}" \
      --non-interactive \
      --agree-tos \
      --register-unsafely-without-email

    ensure_certbot_options
    write_nginx_https "${DOMAIN}" ""
    systemctl enable --now certbot.timer >/dev/null 2>&1 || true
    echo "Wildcard SSL (${DOMAIN} + *.${DOMAIN}) is live and auto-renews via Cloudflare."
    ;;

  manual)
    certbot certonly \
      --manual \
      --preferred-challenges dns \
      -d "${DOMAIN}" \
      -d "*.${DOMAIN}" \
      --agree-tos
    ensure_certbot_options
    write_nginx_https "${DOMAIN}" ""
    echo "Wildcard SSL (${DOMAIN} + *.${DOMAIN}) configured."
    ;;

  single)
    if [[ -z "${SUB_ARG}" ]]; then
      echo "Provide --subdomain <name>"
      exit 1
    fi
    FULL_SUB="${SUB_ARG}.${DOMAIN}"
    certbot certonly --nginx -d "${FULL_SUB}" --non-interactive --agree-tos --register-unsafely-without-email
    ensure_certbot_options
    write_nginx_https "${FULL_SUB}" "${FULL_SUB}"
    echo "HTTPS provisioned for ${FULL_SUB}."
    ;;

  domain)
    if [[ -z "${CUSTOM_DOM}" ]]; then
      echo "Provide --domain <hostname>"
      exit 1
    fi
    certbot certonly --nginx -d "${CUSTOM_DOM}" --non-interactive --agree-tos --register-unsafely-without-email
    ensure_certbot_options
    write_nginx_https "${CUSTOM_DOM}" "${CUSTOM_DOM}"
    echo "HTTPS provisioned for ${CUSTOM_DOM}."
    ;;
esac
