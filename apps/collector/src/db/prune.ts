// SPDX-License-Identifier: AGPL-3.0-only
// Data retention & maintenance: prunes pageviews, events, and stale daily salts.
import { getWritePool } from "./client";

export const DEFAULT_RETENTION_DAYS = 365;
export const MIN_RETENTION_DAYS = 1;
export const MAX_RETENTION_DAYS = 3650;

export function parseRetentionDays(
  raw: string | number | undefined,
  fallback: number = DEFAULT_RETENTION_DAYS
): number {
  const n = typeof raw === "string" ? Number.parseInt(raw, 10) : raw;
  if (typeof n !== "number" || !Number.isFinite(n) || !Number.isInteger(n)) {
    return fallback;
  }
  return Math.min(MAX_RETENTION_DAYS, Math.max(MIN_RETENTION_DAYS, n));
}

export interface PruneResult {
  retentionDays: number;
  cutoffIso: string;
  dryRun: boolean;
  deletedEvents: number;
  deletedPageviews: number;
  deletedSalts: number;
}

export async function pruneOldAnalytics(options: {
  retentionDays?: number;
  dryRun?: boolean;
  nowMs?: number;
} = {}): Promise<PruneResult> {
  const retentionDays = parseRetentionDays(
    options.retentionDays ?? process.env.OKUR_RETENTION_DAYS,
    DEFAULT_RETENTION_DAYS
  );
  const dryRun = Boolean(options.dryRun);
  const nowMs = options.nowMs ?? Date.now();
  const cutoff = new Date(nowMs - retentionDays * 86_400_000);
  const saltCutoffDay = new Date(nowMs - 2 * 86_400_000).toISOString().slice(0, 10);

  const pool = getWritePool();

  if (dryRun) {
    const [evRes, pvRes, saltRes] = await Promise.all([
      pool.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM events WHERE ts < $1", [cutoff]),
      pool.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM pageviews WHERE ts < $1", [cutoff]),
      pool.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM salts WHERE day < $1::date", [
        saltCutoffDay,
      ]),
    ]);
    return {
      retentionDays,
      cutoffIso: cutoff.toISOString(),
      dryRun: true,
      deletedEvents: evRes.rows[0]?.n ?? 0,
      deletedPageviews: pvRes.rows[0]?.n ?? 0,
      deletedSalts: saltRes.rows[0]?.n ?? 0,
    };
  }

  // Delete events first so foreign keys to pageviews stay clean and fast.
  const evDel = await pool.query("DELETE FROM events WHERE ts < $1", [cutoff]);
  const pvDel = await pool.query("DELETE FROM pageviews WHERE ts < $1", [cutoff]);
  const saltDel = await pool.query("DELETE FROM salts WHERE day < $1::date", [saltCutoffDay]);

  return {
    retentionDays,
    cutoffIso: cutoff.toISOString(),
    dryRun: false,
    deletedEvents: evDel.rowCount ?? 0,
    deletedPageviews: pvDel.rowCount ?? 0,
    deletedSalts: saltDel.rowCount ?? 0,
  };
}
