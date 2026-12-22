// SPDX-License-Identifier: AGPL-3.0-only
// Site management write operations, public share tokens, and live verification helpers.
import crypto from "node:crypto";
import { parseSiteConfig, type ValidatedSiteInput } from "@/lib/site-config";
import { getReadOnlyPool, getWritePool, loadLocalEnvFiles } from "./client";
import type { DashboardSite } from "./dashboard";

export function hasWriteDatabase(): boolean {
  loadLocalEnvFiles();
  return Boolean(process.env.DATABASE_URL);
}

interface SiteDbRow {
  id: string;
  name: string;
  domains: string[];
  config: unknown;
  share_token: string | null;
}

function toDashboardSite(row: SiteDbRow): DashboardSite {
  return {
    id: row.id,
    name: row.name,
    domains: row.domains,
    config: parseSiteConfig(row.config),
    shareToken: row.share_token ?? null,
  };
}

export async function listSitesAnyPool(): Promise<DashboardSite[]> {
  loadLocalEnvFiles();
  const pool = process.env.DATABASE_READONLY_URL ? getReadOnlyPool() : getWritePool();
  const res = await pool.query<SiteDbRow>(
    "SELECT id, name, domains, config, share_token FROM sites ORDER BY created_at ASC"
  );
  return res.rows.map(toDashboardSite);
}

export async function upsertSite(
  input: ValidatedSiteInput
): Promise<{ site: DashboardSite; created: boolean }> {
  const pool = getWritePool();
  const existing = await pool.query<{ id: string }>("SELECT id FROM sites WHERE id = $1", [
    input.id,
  ]);
  const created = existing.rows.length === 0;

  const res = await pool.query<SiteDbRow>(
    `INSERT INTO sites (id, name, domains, config)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name,
           domains = EXCLUDED.domains,
           config = EXCLUDED.config
     RETURNING id, name, domains, config, share_token`,
    [input.id, input.name, input.domains, JSON.stringify(input.config)]
  );

  return { site: toDashboardSite(res.rows[0]!), created };
}

export interface SiteSyncReport {
  created: string[];
  updated: string[];
  unchanged: string[];
  untouchedDbSites: string[];
}

/**
 * Upsert-only synchronization from okur.yml.
 * Never deletes sites omitted from the config file so ON DELETE CASCADE
 * cannot accidentally wipe historical pageviews and events.
 */
export async function syncSitesUpsertOnly(
  sites: readonly ValidatedSiteInput[]
): Promise<SiteSyncReport> {
  const pool = getWritePool();
  const existingRes = await pool.query<SiteDbRow>(
    "SELECT id, name, domains, config, share_token FROM sites ORDER BY created_at ASC"
  );
  const existingMap = new Map<string, DashboardSite>();
  for (const row of existingRes.rows) {
    existingMap.set(row.id, toDashboardSite(row));
  }

  const created: string[] = [];
  const updated: string[] = [];
  const unchanged: string[] = [];
  const syncedIds = new Set<string>();

  for (const site of sites) {
    syncedIds.add(site.id);
    const prev = existingMap.get(site.id);
    if (!prev) {
      await upsertSite(site);
      created.push(site.id);
      continue;
    }

    const same =
      prev.name === site.name &&
      JSON.stringify(prev.domains) === JSON.stringify(site.domains) &&
      JSON.stringify(prev.config) === JSON.stringify(site.config);

    if (same) {
      unchanged.push(site.id);
    } else {
      await upsertSite(site);
      updated.push(site.id);
    }
  }

  const untouchedDbSites: string[] = [];
  for (const id of existingMap.keys()) {
    if (!syncedIds.has(id)) {
      untouchedDbSites.push(id);
    }
  }

  return { created, updated, unchanged, untouchedDbSites };
}

export interface LiveHitStatus {
  totalViews24h: number;
  recentViews15m: number;
  latestHit: {
    path: string;
    host: string;
    ts: string;
    words: number | null;
  } | null;
}

export async function getSiteLiveStatus(siteId: string): Promise<LiveHitStatus> {
  loadLocalEnvFiles();
  const pool = process.env.DATABASE_READONLY_URL ? getReadOnlyPool() : getWritePool();
  const [countsRes, latestRes] = await Promise.all([
    pool.query<{ total_24h: number; recent_15m: number }>(
      `SELECT
         COUNT(*) FILTER (WHERE ts >= now() - interval '24 hours')::int AS total_24h,
         COUNT(*) FILTER (WHERE ts >= now() - interval '15 minutes')::int AS recent_15m
       FROM pageviews
       WHERE site_id = $1`,
      [siteId]
    ),
    pool.query<{ path: string; host: string; ts: Date; words: number | null }>(
      `SELECT path, host, ts, words
       FROM pageviews
       WHERE site_id = $1
       ORDER BY ts DESC
       LIMIT 1`,
      [siteId]
    ),
  ]);

  const latest = latestRes.rows[0];
  return {
    totalViews24h: countsRes.rows[0]?.total_24h ?? 0,
    recentViews15m: countsRes.rows[0]?.recent_15m ?? 0,
    latestHit: latest
      ? {
          path: latest.path,
          host: latest.host,
          ts: new Date(latest.ts).toISOString(),
          words: latest.words,
        }
      : null,
  };
}

const SHARE_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

export function generateShareToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export async function rotateSiteShareToken(siteId: string): Promise<string | null> {
  const pool = getWritePool();
  const token = generateShareToken();
  const res = await pool.query<{ share_token: string }>(
    "UPDATE sites SET share_token = $2 WHERE id = $1 RETURNING share_token",
    [siteId, token]
  );
  return res.rows[0]?.share_token ?? null;
}

export async function revokeSiteShareToken(siteId: string): Promise<boolean> {
  const pool = getWritePool();
  const res = await pool.query("UPDATE sites SET share_token = NULL WHERE id = $1", [siteId]);
  return (res.rowCount ?? 0) > 0;
}

export async function findSiteByShareToken(token: string): Promise<DashboardSite | null> {
  if (!SHARE_TOKEN_RE.test(token)) return null;
  const pool = getReadOnlyPool();
  const res = await pool.query<SiteDbRow>(
    "SELECT id, name, domains, config, share_token FROM sites WHERE share_token = $1",
    [token]
  );
  const row = res.rows[0];
  return row ? toDashboardSite(row) : null;
}
