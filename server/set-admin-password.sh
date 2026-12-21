#!/usr/bin/env bash
# set-admin-password.sh - set a new password for TheVillage's "Admin" website login.
# Usage: sudo bash set-admin-password.sh
set -euo pipefail
cd /tmp

APP_USER=app_thevillage
BASE=/srv/apps/thevillage

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }

while true; do
  read -rsp "New password for Admin: " ADMIN_PASSWORD; echo
  [[ ${#ADMIN_PASSWORD} -ge 8 ]] || { echo "Use at least 8 characters."; continue; }
  read -rsp "Type it again: " AGAIN; echo
  [[ "$ADMIN_PASSWORD" == "$AGAIN" ]] && break
  echo "They are different. Try again."
done
export ADMIN_PASSWORD

sudo -u "$APP_USER" -H --preserve-env=ADMIN_PASSWORD bash -euo pipefail -s -- "$BASE" <<'EOS'
NEW="$ADMIN_PASSWORD"
set -a; source "$1/.env"; set +a
export ADMIN_PASSWORD="$NEW"
cd "$1/code/config"
"$1/venv/bin/python" manage.py ensure_admin
EOS
echo "OK: sign in as Admin with the new password."
