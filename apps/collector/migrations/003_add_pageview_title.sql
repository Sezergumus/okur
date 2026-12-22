-- SPDX-License-Identifier: AGPL-3.0-only
-- Add optional page/article title to pageviews for editorial display.

ALTER TABLE pageviews ADD COLUMN IF NOT EXISTS title text;
