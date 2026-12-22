-- SPDX-License-Identifier: AGPL-3.0-only
-- Okur Analytics initial schema (standard PostgreSQL).

CREATE TABLE IF NOT EXISTS sites (
  id text PRIMARY KEY,
  name text NOT NULL,
  domains text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pageviews (
  id uuid PRIMARY KEY,
  site_id text NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  ts timestamptz NOT NULL DEFAULT now(),
  host text NOT NULL,
  path text NOT NULL,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  country char(2),
  device text NOT NULL DEFAULT 'desktop',
  browser text NOT NULL DEFAULT 'Other',
  os text NOT NULL DEFAULT 'Other',
  visitor_hash text NOT NULL,
  words integer CHECK (words IS NULL OR words >= 0),
  engaged_ms integer NOT NULL DEFAULT 0 CHECK (engaged_ms >= 0),
  max_scroll smallint NOT NULL DEFAULT 0 CHECK (max_scroll >= 0 AND max_scroll <= 100),
  reached_end boolean NOT NULL DEFAULT false,
  sections jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pageviews_site_ts
  ON pageviews (site_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_pageviews_site_path_ts
  ON pageviews (site_id, path, ts DESC);

CREATE INDEX IF NOT EXISTS idx_pageviews_site_visitor_ts
  ON pageviews (site_id, visitor_hash, ts DESC);

CREATE TABLE IF NOT EXISTS events (
  id bigserial PRIMARY KEY,
  site_id text NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  pageview_id uuid REFERENCES pageviews(id) ON DELETE SET NULL,
  ts timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  props jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_events_site_ts
  ON events (site_id, ts DESC);

CREATE INDEX IF NOT EXISTS idx_events_site_name_ts
  ON events (site_id, name, ts DESC);

CREATE TABLE IF NOT EXISTS salts (
  day date PRIMARY KEY,
  salt bytea NOT NULL
);

-- Grant read-only SELECT privileges to okur_reader if the role exists.
-- Intentionally excludes the salts table.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'okur_reader') THEN
    GRANT SELECT ON TABLE sites, pageviews, events TO okur_reader;
  END IF;
END
$$;
