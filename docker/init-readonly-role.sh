#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Creates the read-only role used by the Okur Analytics dashboard.
# Run automatically by the postgres image on first container startup.
set -eu

psql -v ON_ERROR_STOP=1 \
  -v reader_password="${OKUR_READER_PASSWORD:-okur_reader_password}" \
  -v db_name="$POSTGRES_DB" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE okur_reader LOGIN PASSWORD :'reader_password';
GRANT CONNECT ON DATABASE :"db_name" TO okur_reader;
GRANT USAGE ON SCHEMA public TO okur_reader;
SQL
