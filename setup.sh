#!/usr/bin/env bash
# ==============================================================================
# AMS 3D Printing — First-Time Production Setup Script (Ubuntu Oracle Free Tier)
# Engineered by RapidShift Labs
# Usage:
#   chmod +x setup.sh update.sh
#   sudo ./setup.sh
# Optional env vars:
#   DOMAIN="ams4printing.com" PORT="12222" SKIP_FIREWALL="0" sudo -E ./setup.sh
#   (Set DOMAIN="" if you want IP-only on port 12222 without Nginx)
# ==============================================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_USER="${APP_USER:-${SUDO_USER:-$(id -un)}}"
PORT="${PORT:-12222}"
DOMAIN="${DOMAIN-ams4printing.com}"
SKIP_FIREWALL="${SKIP_FIREWALL:-0}"
SERVICE_NAME="ams3d"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Please run with sudo: sudo ./setup.sh"
  exit 1
fi

if ! id "$APP_USER" >/dev/null 2>&1; then
  echo "Target user '$APP_USER' does not exist."
  exit 1
fi

run_as_app_user() {
  if [[ "$APP_USER" == "root" ]]; then
    bash -lc "$*"
  else
    su -s /bin/bash "$APP_USER" -c "$*"
  fi
}

echo "==> [1/8] Installing Ubuntu system dependencies..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y \
  curl \
  git \
  build-essential \
  python3 \
  sqlite3 \
  redis-server \
  nginx \
  openssl \
  ca-certificates \
  gnupg

echo "==> [2/8] Ensuring Node.js 22.x is installed..."
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [[ "${NODE_MAJOR:-0}" -ge 22 ]]; then
    NEED_NODE=0
    echo "    Detected Node $(node -v)"
  fi
fi

if [[ "$NEED_NODE" -eq 1 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
  echo "    Installed Node $(node -v)"
fi

NPM_BIN="$(command -v npm)"

echo "==> [2b/8] Ensuring Go toolchain matches go.mod..."
REQ_GO_VER="$(awk '/^go[[:space:]]+/ {print $2; exit}' "$APP_DIR/go.mod" 2>/dev/null || echo "1.27.5")"
GO_BIN="$(command -v go || true)"
if [[ -z "$GO_BIN" && -x /usr/local/go/bin/go ]]; then
  GO_BIN="/usr/local/go/bin/go"
fi
NEED_GO=1
if [[ -n "$GO_BIN" ]]; then
  CUR_GO_VER="$("$GO_BIN" version | awk '{print $3}' | sed 's/^go//')"
  if [[ "$(printf '%s\n%s\n' "$REQ_GO_VER" "$CUR_GO_VER" | sort -V | head -n1)" == "$REQ_GO_VER" ]]; then
    NEED_GO=0
    echo "    Detected Go $CUR_GO_VER (>= $REQ_GO_VER)"
  fi
fi

if [[ "$NEED_GO" -eq 1 ]]; then
  DPKG_ARCH="$(dpkg --print-architecture)"
  case "$DPKG_ARCH" in
    amd64) GO_ARCH="amd64" ;;
    arm64) GO_ARCH="arm64" ;;
    *) echo "Unsupported CPU architecture for Go: $DPKG_ARCH"; exit 1 ;;
  esac
  TARGET_GO="$(curl -fsSL https://go.dev/VERSION?m=text 2>/dev/null | head -n1 | tr -d '\r' || true)"
  if [[ -z "$TARGET_GO" ]]; then
    TARGET_GO="go${REQ_GO_VER}"
  fi
  GO_TGZ="/tmp/${TARGET_GO}.linux-${GO_ARCH}.tar.gz"
  echo "    Installing ${TARGET_GO} (linux/${GO_ARCH})..."
  curl -fsSL "https://go.dev/dl/${TARGET_GO}.linux-${GO_ARCH}.tar.gz" -o "$GO_TGZ"
  rm -rf /usr/local/go
  tar -C /usr/local -xzf "$GO_TGZ"
  rm -f "$GO_TGZ"
  ln -sf /usr/local/go/bin/go /usr/local/bin/go
  ln -sf /usr/local/go/bin/gofmt /usr/local/bin/gofmt
  echo "    Installed $(/usr/local/go/bin/go version)"
fi

echo "==> [3/8] Configuring 50MB memory-capped Redis..."
if [[ -f "$APP_DIR/deploy/redis-ams3d.conf" ]]; then
  if [[ -d /etc/redis/conf.d ]] && grep -qE "^[[:space:]]*include[[:space:]]+/etc/redis/conf\.d" /etc/redis/redis.conf 2>/dev/null; then
    cp "$APP_DIR/deploy/redis-ams3d.conf" /etc/redis/conf.d/ams3d.conf
  elif [[ -f /etc/redis/redis.conf ]]; then
    sed -i '/# BEGIN AMS3D REDIS/,/# END AMS3D REDIS/d' /etc/redis/redis.conf
    {
      echo ""
      echo "# BEGIN AMS3D REDIS"
      cat "$APP_DIR/deploy/redis-ams3d.conf"
      echo "# END AMS3D REDIS"
    } >> /etc/redis/redis.conf
  fi
fi
systemctl enable redis-server
systemctl restart redis-server
redis-cli PING >/dev/null && echo "    Redis alive: $(redis-cli CONFIG GET maxmemory | tr '\n' ' ')"

echo "==> [4/8] Preparing SQLite WAL directories & .env configuration..."
mkdir -p "$APP_DIR/data" "$APP_DIR/data/uploads" "$APP_DIR/backups"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR/data" "$APP_DIR/backups"

if [[ ! -f "$APP_DIR/.env" ]]; then
  if [[ -f "$APP_DIR/.env.example" ]]; then
    cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  else
    touch "$APP_DIR/.env"
  fi

  GEN_AUTH_SECRET="$(openssl rand -hex 32)"
  GEN_ENC_KEY="$(openssl rand -hex 32)"
  DETECTED_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")"
  if [[ -n "$DOMAIN" ]]; then
    SITE_URL="https://${DOMAIN}"
  else
    SITE_URL="http://${DETECTED_IP}:${PORT}"
  fi

  sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=${GEN_AUTH_SECRET}|" "$APP_DIR/.env"
  sed -i "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=${GEN_ENC_KEY}|" "$APP_DIR/.env"
  sed -i "s|^AUTH_URL=.*|AUTH_URL=${SITE_URL}|" "$APP_DIR/.env"
  sed -i "s|^NEXT_PUBLIC_SITE_URL=.*|NEXT_PUBLIC_SITE_URL=${SITE_URL}|" "$APP_DIR/.env"

  chmod 600 "$APP_DIR/.env"
  chown "$APP_USER":"$APP_USER" "$APP_DIR/.env"
  echo "    Generated .env with cryptographic secrets for ${SITE_URL}"
else
  echo "    Existing .env preserved."
fi

echo "==> [5/8] Installing npm + Go modules and building production app..."
if [[ -f "$APP_DIR/package-lock.json" ]]; then
  run_as_app_user "cd '$APP_DIR' && npm ci --no-audit"
else
  run_as_app_user "cd '$APP_DIR' && npm install --no-audit"
fi
run_as_app_user "cd '$APP_DIR' && PATH=/usr/local/go/bin:\$PATH go mod download"
run_as_app_user "cd '$APP_DIR' && PATH=/usr/local/go/bin:\$PATH npm run build"

echo "==> [6/8] Installing systemd unit (${SERVICE_NAME}.service) on port ${PORT}..."
cat >/etc/systemd/system/${SERVICE_NAME}.service <<EOF
[Unit]
Description=AMS 3D Printing Next.js Application (Port ${PORT})
After=network.target redis-server.service

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
EnvironmentFile=${APP_DIR}/.env
ExecStart=${NPM_BIN} run start
Restart=always
RestartSec=5
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"

echo "==> [7/8] Configuring Ubuntu firewall rules & optional Nginx proxy..."
if [[ "$SKIP_FIREWALL" != "1" ]]; then
  for fw_port in "$PORT" 80 443; do
    if command -v iptables >/dev/null 2>&1; then
      if ! iptables -C INPUT -p tcp --dport "$fw_port" -m state --state NEW -j ACCEPT 2>/dev/null; then
        iptables -I INPUT 6 -m state --state NEW -p tcp --dport "$fw_port" -j ACCEPT 2>/dev/null || \
          iptables -A INPUT -p tcp --dport "$fw_port" -m state --state NEW -j ACCEPT 2>/dev/null || true
      fi
    fi
    if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
      ufw allow "${fw_port}/tcp" >/dev/null || true
    fi
  done
  if command -v netfilter-persistent >/dev/null 2>&1; then
    netfilter-persistent save >/dev/null 2>&1 || true
  fi
fi

if [[ -n "$DOMAIN" ]]; then
  cat >/etc/nginx/sites-available/${SERVICE_NAME} <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} www.${DOMAIN};

    client_max_body_size 15M;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 60s;
    }
}
EOF
  ln -sf "/etc/nginx/sites-available/${SERVICE_NAME}" "/etc/nginx/sites-enabled/${SERVICE_NAME}"
  nginx -t
  systemctl enable nginx
  systemctl reload nginx
  echo "    Nginx configured for ${DOMAIN} (HTTP -> 127.0.0.1:${PORT})."
  if nginx -T 2>/dev/null | grep -q "443 ssl"; then
    echo "    IMPORTANT: Other HTTPS sites exist on port 443. Issue SSL for ${DOMAIN} right away so HTTPS does not fall back to another vhost:"
    echo "      sudo certbot --nginx -d ${DOMAIN} -d www.${DOMAIN} --redirect"
  else
    echo "    Next run for HTTPS: sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d ${DOMAIN} -d www.${DOMAIN}"
  fi
fi

echo "==> [8/8] Verifying live HTTP health on port ${PORT}..."
HEALTH_OK=0
for i in $(seq 1 25); do
  CODE="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/api/settings/public" || echo "000")"
  if [[ "$CODE" == "200" ]]; then
    HEALTH_OK=1
    break
  fi
  sleep 1
done

if [[ "$HEALTH_OK" -ne 1 ]]; then
  echo "ERROR: Service did not respond with HTTP 200 within 25s. Recent logs:"
  journalctl -u "${SERVICE_NAME}" -n 40 --no-pager || true
  exit 1
fi

SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")"
echo ""
echo "=================================================================="
echo " AMS 3D Printing deployed cleanly on port ${PORT}!"
echo "------------------------------------------------------------------"
if [[ -n "$DOMAIN" ]]; then
  echo " Site URL:        https://${DOMAIN}"
  echo " First Admin:     https://${DOMAIN}/setup"
  echo " Meta & IG Hub:   https://${DOMAIN}/admin/meta"
  echo " Meta CSV Feed:   https://${DOMAIN}/api/feeds/meta-catalog.csv"
else
  echo " Direct URL:      http://${SERVER_IP}:${PORT}"
  echo " First Admin:     http://${SERVER_IP}:${PORT}/setup"
  echo " Meta & IG Hub:   http://${SERVER_IP}:${PORT}/admin/meta"
  echo " Meta CSV Feed:   http://${SERVER_IP}:${PORT}/api/feeds/meta-catalog.csv"
fi
echo " Future updates:  ./update.sh"
echo " Reminder:        Ensure Oracle Cloud VCN Security List allows TCP ${PORT} (and 80/443)."
echo "=================================================================="
