-- SPDX-License-Identifier: AGPL-3.0-only
-- Ensure the read-only dashboard role cannot read daily salts or future tables by default.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'okur_reader') THEN
    REVOKE ALL ON TABLE salts FROM okur_reader;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      REVOKE SELECT ON TABLES FROM okur_reader;
  END IF;
END
$$;
