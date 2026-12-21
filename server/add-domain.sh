#!/usr/bin/env bash
# add-domain.sh - serve TheVillage on its own domain (keeps the sslip.io address working for the POS apps).
# First point the domain's DNS A records at this server, then:
# Usage: sudo bash add-domain.sh [domain]        (default: thevillage.co.zw, plus www. when it resolves here)
set -euo pipefail
cd /tmp

NAME=thevillage
OLD_DOMAIN=thevillage.77-216-200-15.sslip.io
DOMAIN="${1:-thevillage.co.zw}"
BASE="/srv/apps/${NAME}"
ENV_FILE="$BASE/.env"
SITE="/etc/nginx/sites-available/${NAME}"

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }

SERVER_IP="$(curl -fsS -4 https://api.ipify.org || hostname -I | awk '{print $1}')"
points_here() { getent ahostsv4 "$1" | awk '{print $1}' | grep -qx "$SERVER_IP"; }

echo "==> DNS (this server is $SERVER_IP)"
if ! points_here "$DOMAIN"; then
  echo "$DOMAIN does not point to $SERVER_IP yet."
  echo "Add an A record: $DOMAIN -> $SERVER_IP, wait for it to update, then run this again."
  exit 1
fi
HOSTS=("$DOMAIN")
if points_here "www.$DOMAIN"; then
  HOSTS+=("www.$DOMAIN")
else
  echo "Note: www.$DOMAIN does not point here, so only $DOMAIN is added."
fi
echo "OK: ${HOSTS[*]}"

echo "==> Settings"
add_to_list() {  # add_to_list VAR value: append value to a comma list in .env when missing
  local var=$1 val=$2 current
  if grep -q "^${var}=" "$ENV_FILE"; then
    current="$(grep "^${var}=" "$ENV_FILE" | head -1 | cut -d= -f2-)"
    if ! tr ',' '\n' <<<"$current" | grep -qx "$val"; then
      sed -i "s|^${var}=.*|${var}=${current:+${current},}${val}|" "$ENV_FILE"
    fi
  else
    echo "${var}=${val}" >> "$ENV_FILE"
  fi
}
grep -q "^ALLOWED_HOSTS=" "$ENV_FILE" || echo "ALLOWED_HOSTS=${OLD_DOMAIN},localhost,127.0.0.1" >> "$ENV_FILE"
grep -q "^CSRF_TRUSTED_ORIGINS=" "$ENV_FILE" || echo "CSRF_TRUSTED_ORIGINS=https://${OLD_DOMAIN}" >> "$ENV_FILE"
for h in "${HOSTS[@]}"; do
  add_to_list ALLOWED_HOSTS "$h"
  add_to_list CSRF_TRUSTED_ORIGINS "https://$h"
done
grep -E "^(ALLOWED_HOSTS|CSRF_TRUSTED_ORIGINS)=" "$ENV_FILE"

echo "==> Nginx"
cp "$SITE" "$SITE.bak.$(date +%Y%m%d%H%M%S)"
for h in "${HOSTS[@]}"; do
  grep -qE "server_name[^;]*[[:space:]]${h//./\\.}[[:space:];]" "$SITE" || \
    sed -i -E "s|(server_name[^;]*${OLD_DOMAIN//./\\.})([^;]*);|\1\2 ${h};|" "$SITE"
done
nginx -t -q && systemctl reload nginx

echo "==> HTTPS certificate"
CERT_ARGS=(-d "$OLD_DOMAIN")
for h in "${HOSTS[@]}"; do CERT_ARGS+=(-d "$h"); done
certbot --nginx --expand "${CERT_ARGS[@]}" --redirect --non-interactive --agree-tos

echo "==> Restart"
systemctl restart "$NAME"
sleep 3

FAILED=0
for h in "${HOSTS[@]}" "$OLD_DOMAIN"; do
  if curl -fsS "https://${h}/health/" >/dev/null; then
    echo "OK: https://${h}"
  else
    echo "Not answering: https://${h}"; FAILED=1
  fi
done
if [[ $FAILED -ne 0 ]]; then
  echo "Recent messages:"; journalctl -u "$NAME" -n 30 --no-pager; exit 1
fi
