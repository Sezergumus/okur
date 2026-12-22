-- SPDX-License-Identifier: AGPL-3.0-only
-- Initializes the read-only role used by the local Okur Analytics dashboard.
-- Applied automatically by Postgres on first Docker container startup.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'okur_reader') THEN
    CREATE ROLE okur_reader LOGIN PASSWORD 'okur_reader_password';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE okur TO okur_reader;
GRANT USAGE ON SCHEMA public TO okur_reader;
