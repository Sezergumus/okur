#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
set -eu

if [ -n "${DATABASE_URL:-}" ] && [ "${OKUR_SKIP_MIGRATE:-0}" != "1" ]; then
  echo "[okur] Running database migrations..."
  node /app/apps/collector/dist/cli/migrate.cjs
fi

CONFIG_FILE="${OKUR_CONFIG_FILE:-}"
if [ -z "$CONFIG_FILE" ]; then
  if [ -f /app/okur.yml ]; then
    CONFIG_FILE=/app/okur.yml
  elif [ -f /app/okur.yaml ]; then
    CONFIG_FILE=/app/okur.yaml
  fi
fi

if [ -n "$CONFIG_FILE" ] && [ -f "$CONFIG_FILE" ] && [ -n "${DATABASE_URL:-}" ]; then
  echo "[okur] Syncing sites from $CONFIG_FILE (upsert-only)..."
  node /app/apps/collector/dist/cli/site-sync.cjs --file "$CONFIG_FILE"
fi

if [ -z "${OKUR_DASHBOARD_PASSWORD:-}" ]; then
  echo "[okur] OKUR_DASHBOARD_PASSWORD is not set: tracking works, but /dashboard returns 404."
fi

echo "[okur] Starting collector server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec node /app/apps/collector/server.js
