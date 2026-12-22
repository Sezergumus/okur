-- SPDX-License-Identifier: AGPL-3.0-only
-- Optional public read-only share token per site (/share/[token]).

ALTER TABLE sites
  ADD COLUMN IF NOT EXISTS share_token text UNIQUE;
