#!/usr/bin/env bash
# ==============================================================================
# AMS 3D Printing — Zero-Data-Loss Update & Redeploy Script
# Engineered by RapidShift Labs
# Usage:
#   ./update.sh                  (git pull, install if lockfile changed, build, restart)
#   ./update.sh --skip-git       (build & restart existing files uploaded via SCP/rsync)
#   ./update.sh --force-install  (force npm ci before build)
#   ./update.sh --branch main    (pull a specific git branch)
# ==============================================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_NAME="ams3d"
PM2_NAME="${PM2_NAME:-$SERVICE_NAME}"
PORT="${PORT:-12222}"
SKIP_GIT=0
FORCE_INSTALL=0
BRANCH=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-git)
      SKIP_GIT=1
      shift
      ;;
    --force-install)
      FORCE_INSTALL=1
      shift
      ;;
    --branch)
      BRANCH="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: ./update.sh [--skip-git] [--force-install] [--branch <name>]"
      exit 1
      ;;
  esac
done

cd "$APP_DIR"

if [[ -f "$APP_DIR/.env" ]]; then
  # shellcheck disable=SC1091
  set -a; source "$APP_DIR/.env"; set +a
fi

PORT="${PORT:-12222}"
DB_FILE="${DATABASE_PATH:-$APP_DIR/data/ams3d.db}"
BACKUP_DIR="$APP_DIR/backups"
mkdir -p "$BACKUP_DIR"

echo "==> [1/6] Creating WAL-safe SQLite backup before update..."
BACKUP_FILE=""
if [[ -f "$DB_FILE" ]]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  BACKUP_FILE="$BACKUP_DIR/ams3d-${STAMP}.db"
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "$DB_FILE" ".backup '$BACKUP_FILE'"
  else
    cp "$DB_FILE" "$BACKUP_FILE"
  fi
  echo "    Backed up SQLite DB to: $BACKUP_FILE"
  # Retain newest 10 backups cleanly
  ls -1t "$BACKUP_DIR"/ams3d-*.db 2>/dev/null | tail -n +11 | xargs -r rm -f
else
  echo "    No existing SQLite DB found at $DB_FILE (fresh install will auto-initialize)."
fi

LOCK_BEFORE=""
if [[ -f "$APP_DIR/package-lock.json" ]]; then
  LOCK_BEFORE="$(sha256sum "$APP_DIR/package-lock.json" | awk '{print $1}')"
fi

if [[ "$SKIP_GIT" -eq 0 ]]; then
  echo "==> [2/6] Pulling latest code from git..."
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    CURRENT_BRANCH="${BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
    git pull --ff-only origin "$CURRENT_BRANCH"
  else
    echo "    Directory is not a git repository; skipping git pull."
  fi
else
  echo "==> [2/6] Skipping git pull (--skip-git)."
fi

LOCK_AFTER=""
if [[ -f "$APP_DIR/package-lock.json" ]]; then
  LOCK_AFTER="$(sha256sum "$APP_DIR/package-lock.json" | awk '{print $1}')"
fi

echo "==> [3/6] Checking npm & Go toolchain dependencies..."
if [[ "$FORCE_INSTALL" -eq 1 ]] || [[ ! -d "$APP_DIR/node_modules" ]] || [[ "$LOCK_BEFORE" != "$LOCK_AFTER" ]]; then
  if [[ -f "$APP_DIR/package-lock.json" ]]; then
    npm ci --no-audit
  else
    npm install --no-audit
  fi
else
  echo "    package-lock.json unchanged; skipping npm ci."
fi

export PATH="/usr/local/go/bin:$PATH"
REQ_GO_VER="$(awk '/^go[[:space:]]+/ {print $2; exit}' "$APP_DIR/go.mod" 2>/dev/null || echo "1.27.5")"
NEED_GO=1
if command -v go >/dev/null 2>&1; then
  CUR_GO_VER="$(go version | awk '{print $3}' | sed 's/^go//')"
  if [[ "$(printf '%s\n%s\n' "$REQ_GO_VER" "$CUR_GO_VER" | sort -V | head -n1)" == "$REQ_GO_VER" ]]; then
    NEED_GO=0
    echo "    Go $CUR_GO_VER already installed (>= $REQ_GO_VER)."
  fi
fi

if [[ "$NEED_GO" -eq 1 ]]; then
  SUDO=""
  if [[ "$(id -u)" -ne 0 ]]; then
    SUDO="sudo"
  fi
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
  echo "    Installing ${TARGET_GO} (linux/${GO_ARCH}) for Next.js Go routes..."
  curl -fsSL "https://go.dev/dl/${TARGET_GO}.linux-${GO_ARCH}.tar.gz" -o "$GO_TGZ"
  $SUDO rm -rf /usr/local/go
  $SUDO tar -C /usr/local -xzf "$GO_TGZ"
  rm -f "$GO_TGZ"
  $SUDO ln -sf /usr/local/go/bin/go /usr/local/bin/go
  $SUDO ln -sf /usr/local/go/bin/gofmt /usr/local/bin/gofmt
  echo "    Installed $(go version)"
fi

if [[ -f "$APP_DIR/go.mod" ]]; then
  go mod download
fi

echo "==> [4/6] Building Next.js production bundle (live service stays up during build)..."
npm run build

echo "==> [5/6] Restarting ${SERVICE_NAME} and clearing app Redis cache..."
RESTART_MODE="manual"
if command -v pm2 >/dev/null 2>&1 && pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
  pm2 restart "$PM2_NAME" --update-env
  RESTART_MODE="pm2"
  echo "    Restarted PM2 process '${PM2_NAME}' (--update-env)."
elif systemctl is-active --quiet "${SERVICE_NAME}.service" 2>/dev/null || systemctl is-enabled --quiet "${SERVICE_NAME}.service" 2>/dev/null; then
  sudo systemctl restart "$SERVICE_NAME"
  RESTART_MODE="systemd"
  echo "    Restarted systemd service '${SERVICE_NAME}'."
else
  echo "    Note: Neither PM2 app '${PM2_NAME}' nor active systemd service '${SERVICE_NAME}' found. Restart your Node process manually."
fi

if command -v redis-cli >/dev/null 2>&1 && redis-cli PING >/dev/null 2>&1; then
  redis-cli --scan --pattern "ams3d:*" | xargs -r redis-cli DEL >/dev/null || true
  echo "    Flushed ams3d:* Redis cache keys."
fi

echo "==> [6/6] Verifying live HTTP health on port ${PORT}..."
HEALTH_OK=0
for i in $(seq 1 25); do
  CODE_API="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/api/settings/public" || echo "000")"
  CODE_HOME="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/" || echo "000")"
  if [[ "$CODE_API" == "200" ]] && [[ "$CODE_HOME" == "200" ]]; then
    HEALTH_OK=1
    break
  fi
  sleep 1
done

if [[ "$HEALTH_OK" -ne 1 ]]; then
  echo "ERROR: Service health check failed after restart! Recent logs:"
  if [[ "$RESTART_MODE" == "pm2" ]]; then
    pm2 logs "${PM2_NAME}" --lines 40 --nostream || true
  else
    sudo journalctl -u "${SERVICE_NAME}" -n 40 --no-pager || true
  fi
  if [[ -n "$BACKUP_FILE" ]]; then
    echo "To restore your pre-update DB snapshot if needed:"
    if [[ "$RESTART_MODE" == "pm2" ]]; then
      echo "  pm2 stop ${PM2_NAME} && cp '$BACKUP_FILE' '$DB_FILE' && pm2 start ${PM2_NAME}"
    else
      echo "  sudo systemctl stop ${SERVICE_NAME} && cp '$BACKUP_FILE' '$DB_FILE' && sudo systemctl start ${SERVICE_NAME}"
    fi
  fi
  exit 1
fi

echo ""
echo "=================================================================="
echo " Update complete! AMS 3D Printing is healthy on port ${PORT}."
if [[ -n "$BACKUP_FILE" ]]; then
  echo " Pre-update DB backup: ${BACKUP_FILE}"
fi
echo "=================================================================="
