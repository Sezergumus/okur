// SPDX-License-Identifier: AGPL-3.0-only
import { generateDailySalt, utcDayString } from "@/lib/hash";
import {
  mergeEngagement,
  type StoredSectionsMap,
} from "@/lib/reading";
import type {
  ValidEngagementPayload,
  ValidEventPayload,
  ValidPageviewPayload,
} from "@/lib/validation";
import { getWritePool } from "./client";

export interface SiteRecord {
  id: string;
  name: string;
  domains: string[];
}

export async function findSiteById(siteId: string): Promise<SiteRecord | null> {
  const pool = getWritePool();
  const res = await pool.query<SiteRecord>(
    "SELECT id, name, domains FROM sites WHERE id = $1",
    [siteId]
  );
  return res.rows[0] ?? null;
}

export async function getOrCreateDailySalt(now: Date = new Date()): Promise<Buffer> {
  const pool = getWritePool();
  const day = utcDayString(now);

  const existing = await pool.query<{ salt: Buffer }>(
    "SELECT salt FROM salts WHERE day = $1",
    [day]
  );
  if (existing.rows[0]?.salt) {
    return existing.rows[0].salt;
  }

  const freshSalt = generateDailySalt();
  await pool.query(
    "INSERT INTO salts (day, salt) VALUES ($1, $2) ON CONFLICT (day) DO NOTHING",
    [day, freshSalt]
  );
  // Delete previous days' salts so visitors cannot be linked across UTC days.
  await pool.query("DELETE FROM salts WHERE day < $1", [day]);

  const current = await pool.query<{ salt: Buffer }>(
    "SELECT salt FROM salts WHERE day = $1",
    [day]
  );
  return current.rows[0]?.salt ?? freshSalt;
}

export async function recordPageview(input: {
  payload: ValidPageviewPayload;
  host: string;
  country: string | null;
  device: string;
  browser: string;
  os: string;
  visitorHash: string;
}): Promise<void> {
  const pool = getWritePool();
  const { payload, host, country, device, browser, os, visitorHash } = input;
  await pool.query(
    `INSERT INTO pageviews (
      id, site_id, host, path, title, referrer_host,
      utm_source, utm_medium, utm_campaign,
      country, device, browser, os, visitor_hash, words
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9,
      $10, $11, $12, $13, $14, $15
    )
    ON CONFLICT (id) DO NOTHING`,
    [
      payload.id,
      payload.siteId,
      host,
      payload.path,
      payload.title,
      payload.referrerHost,
      payload.utmSource,
      payload.utmMedium,
      payload.utmCampaign,
      country,
      device,
      browser,
      os,
      visitorHash,
      payload.words,
    ]
  );
}

export type EngagementApplyResult =
  | { status: "updated" }
  | { status: "missing" }
  | { status: "rejected"; reason: string };

export async function recordEngagement(
  payload: ValidEngagementPayload,
  nowMs: number = Date.now()
): Promise<EngagementApplyResult> {
  const pool = getWritePool();
  const res = await pool.query<{
    ts: Date;
    engaged_ms: number;
    max_scroll: number;
    reached_end: boolean;
    words: number | null;
    sections: StoredSectionsMap | null;
  }>(
    `SELECT ts, engaged_ms, max_scroll, reached_end, words, sections
     FROM pageviews
     WHERE id = $1 AND site_id = $2`,
    [payload.id, payload.siteId]
  );

  const row = res.rows[0];
  if (!row) {
    return { status: "missing" };
  }

  const merged = mergeEngagement(
    {
      tsMs: new Date(row.ts).getTime(),
      engagedMs: row.engaged_ms,
      maxScroll: row.max_scroll,
      reachedEnd: row.reached_end,
      words: row.words,
      sections: row.sections,
    },
    {
      engagedMs: payload.engagedMs,
      maxScroll: payload.maxScroll,
      reachedEnd: payload.reachedEnd,
      words: payload.words,
      sections: payload.sections,
    },
    nowMs
  );

  if (!merged.ok) {
    return { status: "rejected", reason: merged.reason };
  }

  await pool.query(
    `UPDATE pageviews
     SET engaged_ms = GREATEST(engaged_ms, $3),
         max_scroll = GREATEST(max_scroll, $4::smallint),
         reached_end = reached_end OR $5,
         words = COALESCE($6, words),
         sections = $7::jsonb,
         updated_at = now()
     WHERE id = $1 AND site_id = $2`,
    [
      payload.id,
      payload.siteId,
      merged.engagedMs,
      merged.maxScroll,
      merged.reachedEnd,
      merged.words,
      merged.sections ? JSON.stringify(merged.sections) : null,
    ]
  );

  return { status: "updated" };
}

export async function recordCustomEvent(payload: ValidEventPayload): Promise<void> {
  const pool = getWritePool();
  let linkedPageviewId: string | null = null;
  if (payload.pageviewId) {
    const exists = await pool.query<{ id: string }>(
      "SELECT id FROM pageviews WHERE id = $1 AND site_id = $2",
      [payload.pageviewId, payload.siteId]
    );
    if (exists.rows[0]) {
      linkedPageviewId = payload.pageviewId;
    }
  }

  await pool.query(
    `INSERT INTO events (site_id, pageview_id, name, props)
     VALUES ($1, $2, $3, $4::jsonb)`,
    [payload.siteId, linkedPageviewId, payload.name, JSON.stringify(payload.props)]
  );
}
