#!/usr/bin/env bash
# setup-vps.sh - put TheVillage on VPS 2 for the first time. Safe to run again if it stops halfway.
# Usage: sudo bash setup-vps.sh
# Later updates: sudo deploy.sh thevillage
set -euo pipefail
cd /tmp

NAME=thevillage
DOMAIN=thevillage.77-216-200-15.sslip.io
REPO=https://github.com/Tahsinga/thevillage.git
APP_USER="app_${NAME}"
BASE="/srv/apps/${NAME}"
UNIT="/etc/systemd/system/${NAME}.service"
SITE="/etc/nginx/sites-available/${NAME}"

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }

echo "Choose the password for TheVillage's Admin website login (at least 10 characters)."
while true; do
  read -rsp "Admin password: " ADMIN_PASSWORD; echo
  [[ ${#ADMIN_PASSWORD} -ge 10 ]] || { echo "Too short."; continue; }
  read -rsp "Type it again: " AGAIN; echo
  [[ "$ADMIN_PASSWORD" == "$AGAIN" ]] && break
  echo "They are different. Try again."
done
export ADMIN_PASSWORD

if [[ ! -e "$UNIT" ]]; then
  newapp.sh "$NAME" "$DOMAIN" config.wsgi:application wsgi 2
fi

echo "==> Settings"
set_env() {  # set_env NAME value: add the setting only when it is missing
  grep -q "^$1=" "$BASE/.env" || echo "$1=$2" >> "$BASE/.env"
}
sed -i 's|^APP_DIR=.*|APP_DIR=config|; /^DJANGO_SECRET_KEY=/d; /^DJANGO_DEBUG=/d; /^STATIC_ROOT=/d; /^MEDIA_ROOT=/d' "$BASE/.env"
set_env SECRET_KEY "$(openssl rand -hex 32)"
set_env DEBUG False
set_env CSRF_TRUSTED_ORIGINS "https://${DOMAIN}"
set_env SESSION_COOKIE_SECURE True
set_env CSRF_COOKIE_SECURE True
set_env SALES_PRICES_INCLUDE_TAX True

# Branch syncs can be large: threads and a longer limit, the same as Lora.
sed -i 's|--workers 2 --timeout 60|--workers 2 --threads 4 --timeout 300|' "$UNIT"
systemctl daemon-reload

# The app serves its own styles and scripts, so nginx must not look for them.
sed -i '/location \/static\/ /d; s|proxy_read_timeout 60s;|proxy_read_timeout 300s;|' "$SITE"
nginx -t -q && systemctl reload nginx

echo "==> Code"
if [[ ! -d "$BASE/code/.git" ]]; then
  sudo -u "$APP_USER" -H git clone -q "$REPO" "$BASE/code"
fi
deploy.sh "$NAME"

echo "==> Admin login"
sudo -u "$APP_USER" -H --preserve-env=ADMIN_PASSWORD bash -euo pipefail -s -- "$BASE" <<'EOS'
set -a; source "$1/.env"; set +a
cd "$1/code/config"
"$1/venv/bin/python" manage.py ensure_admin
EOS
unset ADMIN_PASSWORD AGAIN

echo "==> HTTPS"
if ! grep -q "ssl_certificate " "$SITE"; then
  certbot --nginx -d "$DOMAIN" --redirect --non-interactive --agree-tos
fi

sleep 2
if curl -fsS "https://${DOMAIN}/health/" >/dev/null && curl -fsS "https://${DOMAIN}/login/" | grep -q TheVillage; then
  echo
  echo "OK: TheVillage is online at https://${DOMAIN}"
else
  echo "The site did not answer. Recent messages:"
  journalctl -u "$NAME" -n 30 --no-pager
  exit 1
fi
