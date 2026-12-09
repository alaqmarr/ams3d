# Deploying AMS 3D Printing on Ubuntu Oracle Free Tier (Port 12222)

Engineered by **RapidShift Labs** for **AMS 3D Printing**.

## 1. Automated First-Time Setup (`setup.sh`)
Clone or upload the repository onto your Ubuntu Oracle Free Tier VM (ARM64 Ampere or AMD64), then run:

```bash
chmod +x setup.sh update.sh
sudo ./setup.sh
```

Or deploy immediately behind Nginx with your domain (`ams4printing.com`):

```bash
DOMAIN="ams4printing.com" sudo -E ./setup.sh
```

Wait for DNS A-records (`@` and `www`) to point to your Oracle VM public IP, then enable free HTTPS via Certbot:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d ams4printing.com -d www.ams4printing.com
```

What `setup.sh` configures automatically:
1. Installs Ubuntu packages (`curl`, `git`, `build-essential`, `python3`, `sqlite3`, `redis-server`, `nginx`, `openssl`), Node.js 22 LTS, and Go (`>= 1.27.5` matching `go.mod` for Next.js `route.go` / `proxy.go` compilation).
2. Applies `deploy/redis-ams3d.conf` (`50mb`, `allkeys-lru`, zero disk persistence) to `redis-server`.
3. Creates `data/`, `data/uploads/`, `backups/`, and generates `.env` with cryptographic `AUTH_SECRET` and `ENCRYPTION_KEY` (preserving any existing `.env`).
4. Runs `npm ci`, `go mod download`, + `npm run build` and installs `ams3d.service` on port `12222`.
5. Opens firewall port `12222` (plus `80`/`443`), optionally configures Nginx reverse proxy, and verifies HTTP `200` health.

> **Oracle Cloud Security List:** In OCI Networking → Virtual Cloud Networks → Security Lists → Ingress Rules, allow TCP port `12222` (or `80`/`443` when using Nginx + SSL).

## 2. Zero-Data-Loss Updates (`update.sh`)
Every time you push new code and want to update production safely:

```bash
./update.sh
```

For SCP / rsync uploads without git:

```bash
./update.sh --skip-git
```

What `update.sh` does:
1. Takes an atomic WAL-safe SQLite snapshot in `backups/` (`sqlite3 .backup`) and retains the latest 10 backups.
2. Pulls latest changes (`git pull --ff-only`), only runs `npm ci` if `package-lock.json` changed, automatically installs Go (`>= go.mod` version for `amd64`/`arm64`) if missing/outdated, runs `go mod download`, and runs `npm run build` **before** touching the running service.
3. Restarts `ams3d.service`, clears `ams3d:*` Redis cache keys, and verifies HTTP `200` on both `/api/settings/public` and `/`.

## 3. First Admin & Integrations Setup
1. Visit `/setup` (or `http://<server-ip>:12222/setup`) to create your `super_admin` account.
2. Configure Cloudflare R2 & CARTO Maps keys inside `/admin/settings` → **Integrations**.
3. Configure Meta App / Instagram Business / Ads / Catalog / Pixel inside `/admin/meta`.

## 4. Hero Product Subdomains & Wildcard Auto-SSL (`*.ams4printing.com`)
Create dedicated product landing pages like `fmb.ams4printing.com` inside `/admin/microsites`.

1. **Wildcard DNS**: Add an `A` record `*` (and `@`) pointing to your Oracle VM public IP (`SERVER_PUBLIC_IP`).
2. **One-Command Wildcard Auto-SSL** (with Cloudflare DNS):
```bash
cd ~/ams3d && chmod +x deploy/setup-wildcard-ssl.sh
sudo ./deploy/setup-wildcard-ssl.sh --cloudflare
```
Or for any other DNS registrar (`--manual-dns`), or a single subdomain (`--subdomain fmb`).
Once active, every new hero subdomain created in `/admin/microsites` works automatically with HTTPS and shows live DNS, SSL, and routing status in the admin dashboard.
