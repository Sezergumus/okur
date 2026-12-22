-- SPDX-License-Identifier: AGPL-3.0-only
-- Add per-site configuration (sections, readingWpm, articlePrefixes) as JSONB.

ALTER TABLE sites
  ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;
