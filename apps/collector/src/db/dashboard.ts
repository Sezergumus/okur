// SPDX-License-Identifier: AGPL-3.0-only
import { DEFAULT_READING_WPM, READ_FRACTION } from "@/lib/reading";
import {
  buildArticlePredicateSql,
  buildSectionFilterSql,
  clampReadingWpm,
  isArticlePath,
  normalizeSectionFilter as normalizeConfiguredSectionFilter,
  parseSiteConfig,
  type SiteConfig,
  type SiteSectionConfig,
} from "@/lib/site-config";
import { sourceAliasParams, sourceSql } from "@/lib/sources";
import { getReadOnlyPool } from "./client";

export type PathSectionFilter = string;
export type DayWindow = 1 | 7 | 30 | 90;

export type { SiteConfig, SiteSectionConfig };

export interface OverviewFilters {
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  country?: string;
  device?: string;
  browser?: string;
  os?: string;
  event?: string;
}

export interface DashboardSite {
  id: string;
  name: string;
  domains: string[];
  config: SiteConfig;
  shareToken: string | null;
}

interface SiteRow {
  id: string;
  name: string;
  domains: string[];
  config: unknown;
  share_token: string | null;
}

function mapSiteRow(row: SiteRow): DashboardSite {
  return {
    id: row.id,
    name: row.name,
    domains: row.domains,
    config: parseSiteConfig(row.config),
    shareToken: row.share_token ?? null,
  };
}

/** How article views ended. Visits whose page is still open are in none of these. */
export interface OutcomeCounts {
  articleViews: number;
  reads: number;
  skims: number;
  lefts: number;
}

export interface DailyPoint extends OutcomeCounts {
  day: string;
  views: number;
  visitors: number;
}

export interface RhythmCell {
  dow: number;
  hour: number;
  views: number;
  articleViews: number;
  articleReads: number;
}

export interface PageRow {
  path: string;
  title: string | null;
  views: number;
  visitors: number;
  medianEngagedMs: number;
  words: number | null;
  readCount: number;
  skimCount: number;
  leftEarlyCount: number;
}

export interface SourceRow extends OutcomeCounts {
  name: string;
  views: number;
  visitors: number;
}

export interface CampaignRow extends OutcomeCounts {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  views: number;
  visitors: number;
}

export interface EntryExitRow {
  path: string;
  title: string | null;
  count: number;
  visitors: number;
}

export interface BreakdownRow extends OutcomeCounts {
  label: string;
  views: number;
  visitors: number;
}

export interface EventPropValueCount {
  value: string;
  count: number;
}

export interface EventPropBreakdown {
  key: string;
  values: EventPropValueCount[];
}

export interface EventSummaryRow {
  name: string;
  count: number;
  uniqueViews: number;
  sampleProps: Record<string, unknown> | null;
  propBreakdowns: EventPropBreakdown[];
}

/** The latest article view of one visitor. */
export interface ReaderRow {
  hash: string;
  ts: string;
  path: string;
  title: string | null;
  source: string;
  engagedMs: number;
  outcome: ReadingOutcomeLabel;
}

/** An article whose first recorded visit falls inside the window. */
export interface ArticleLaunch {
  day: string;
  path: string;
  title: string | null;
}

export interface PeriodTotals {
  views: number;
  visitors: number;
  sessions: number;
  medianEngagedMs: number;
  medianScroll: number;
  engagedSampleCount: number;
  articleViews: number;
  articleReads: number;
  articleSkims: number;
  readRatePct: number | null;
}

export interface OverviewData {
  site: DashboardSite;
  days: DayWindow;
  section: PathSectionFilter;
  filters: OverviewFilters;
  windowStartIso: string;
  windowEndIso: string;
  activeReaders: number;
  totals: PeriodTotals;
  previousTotals: {
    views: number;
    visitors: number;
    sessions: number;
    medianEngagedMs: number;
    articleViews: number;
    articleReads: number;
    readRatePct: number | null;
  };
  daily: DailyPoint[];
  launches: ArticleLaunch[];
  latestReaders: ReaderRow[];
  /** Up to five of the visitors active right now, latest first. */
  hereNow: string[];
  rhythm: RhythmCell[];
  topPages: PageRow[];
  sources: SourceRow[];
  campaigns: CampaignRow[];
  entryPages: EntryExitRow[];
  exitPages: EntryExitRow[];
  countries: BreakdownRow[];
  devices: BreakdownRow[];
  browsers: BreakdownRow[];
  operatingSystems: BreakdownRow[];
  events: EventSummaryRow[];
}

export interface SectionDwellRow {
  sectionId: string;
  order: number;
  title: string | null;
  words: number | null;
  viewsWithSections: number;
  engagedReaders: number;
  medianDwellMs: number;
  p75DwellMs: number;
  allReadersMedianMs: number;
}

export interface ArticleDetailData {
  site: DashboardSite;
  path: string;
  title: string | null;
  days: DayWindow;
  summary: {
    views: number;
    visitors: number;
    words: number | null;
    readCount: number;
    skimCount: number;
    leftEarlyCount: number;
    reachedEndCount: number;
    medianEngagedMs: number;
    p75EngagedMs: number;
    medianScroll: number;
  };
  previous: OutcomeCounts & { views: number; visitors: number; medianEngagedMs: number };
  daily: DailyPoint[];
  sources: SourceRow[];
  sections: SectionDwellRow[];
  latestReaders: ReaderRow[];
}

function readThresholdSql(prefix = "", readingWpm: number = DEFAULT_READING_WPM): string {
  const safeWpm = clampReadingWpm(readingWpm);
  return `${prefix}reached_end AND ${prefix}words IS NOT NULL AND ${prefix}words > 0 AND ${prefix}engaged_ms >= ((${READ_FRACTION} * ${prefix}words * 60000.0) / ${safeWpm}.0)`;
}

/**
 * The tracker reports reading time and depth when a visitor leaves the page, so
 * a fresh view without either is a page that is still open, not one left early.
 */
export function openVisitSql(prefix = ""): string {
  return `(NOT ${prefix}reached_end AND ${prefix}engaged_ms = 0 AND ${prefix}max_scroll = 0 AND ${prefix}ts > now() - interval '30 minutes')`;
}

interface OutcomeSql {
  open: string;
  article: string;
  read: string;
  skim: string;
  left: string;
  /** SELECT columns that fill OutcomeCounts. */
  counts: string;
  /** Median engaged time of the views that have ended. */
  median: string;
}

function outcomeSql(prefix: string, readingWpm: number): OutcomeSql {
  const open = openVisitSql(prefix);
  const isArticle = `${prefix}words > 0`;
  const read = `(${readThresholdSql(prefix, readingWpm)})`;
  const article = `(${isArticle} AND NOT ${open})`;
  const skim = `(${isArticle} AND ${prefix}reached_end AND NOT ${read})`;
  const left = `(${isArticle} AND NOT ${prefix}reached_end AND NOT ${open})`;
  return {
    open,
    article,
    read,
    skim,
    left,
    counts: `COUNT(*) FILTER (WHERE ${article})::int AS "articleViews",
         COUNT(*) FILTER (WHERE ${read})::int AS reads,
         COUNT(*) FILTER (WHERE ${skim})::int AS skims,
         COUNT(*) FILTER (WHERE ${left})::int AS lefts`,
    median: `COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ${prefix}engaged_ms) FILTER (WHERE NOT ${open})), 0)::int`,
  };
}

export interface WindowRange {
  since: Date;
  prevSince: Date;
  prevUntil: Date;
  /** Start of every bucket, oldest first: 24 UTC hours or whole UTC days. */
  buckets: string[];
}

/**
 * A window is made of whole UTC buckets, so the totals always equal the sum of
 * the chart. The previous window stops at the same moment of its last bucket,
 * which keeps a half-finished day from being compared with a full one.
 */
export function windowRange(days: DayWindow, nowMs: number = Date.now()): WindowRange {
  const unit = days === 1 ? 3_600_000 : 86_400_000;
  const count = days === 1 ? 24 : days;
  const since = Math.floor(nowMs / unit) * unit - (count - 1) * unit;
  return {
    since: new Date(since),
    prevSince: new Date(since - count * unit),
    prevUntil: new Date(nowMs - count * unit),
    buckets: Array.from({ length: count }, (_, i) => {
      const iso = new Date(since + i * unit).toISOString();
      return days === 1 ? `${iso.slice(0, 13)}:00Z` : iso.slice(0, 10);
    }),
  };
}

function bucketSql(days: DayWindow, prefix = ""): string {
  return days === 1
    ? `to_char(date_trunc('hour', ${prefix}ts AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00"Z"')`
    : `to_char(${prefix}ts AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
}

function fillBuckets(buckets: string[], rows: DailyPoint[]): DailyPoint[] {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  return buckets.map(
    (day) =>
      byDay.get(day) ?? { day, views: 0, visitors: 0, articleViews: 0, reads: 0, skims: 0, lefts: 0 }
  );
}

interface ReaderSqlRow {
  hash: string;
  ts: Date;
  path: string;
  title: string | null;
  source: string;
  engaged_ms: number;
  outcome: ReadingOutcomeLabel;
}

/** One row per visitor, taking the latest article view of each. */
function latestPerVisitor(rows: ReaderSqlRow[], limit: number): ReaderRow[] {
  const seen = new Set<string>();
  const out: ReaderRow[] = [];
  for (const r of rows) {
    if (out.length >= limit) break;
    if (seen.has(r.hash)) continue;
    seen.add(r.hash);
    out.push({
      hash: r.hash,
      ts: new Date(r.ts).toISOString(),
      path: r.path,
      title: r.title,
      source: r.source,
      engagedMs: r.engaged_ms,
      outcome: r.outcome,
    });
  }
  return out;
}

const LAUNCH_LIMIT = 6;
/** Before this much history, a first visit says when tracking began, not when an article came out. */
const LAUNCH_MIN_HISTORY_MS = 2 * 86_400_000;

/** First recorded visit of each path, leaving out those as old as the tracking itself. */
async function getFirstSeen(siteId: string, paths: string[]): Promise<Map<string, Date>> {
  if (paths.length === 0) return new Map();
  const res = await getReadOnlyPool().query<{
    path: string;
    first_ts: Date | null;
    site_first_ts: Date | null;
  }>(
    `SELECT u.path,
       (SELECT MIN(ts) FROM pageviews WHERE site_id = $1 AND path = u.path) AS first_ts,
       (SELECT MIN(ts) FROM pageviews WHERE site_id = $1) AS site_first_ts
     FROM unnest($2::text[]) AS u(path)`,
    [siteId, paths]
  );
  const out = new Map<string, Date>();
  for (const row of res.rows) {
    if (!row.first_ts || !row.site_first_ts) continue;
    const first = new Date(row.first_ts);
    if (first.getTime() - new Date(row.site_first_ts).getTime() >= LAUNCH_MIN_HISTORY_MS) {
      out.set(row.path, first);
    }
  }
  return out;
}

export async function siteHasVisits(siteId: string): Promise<boolean> {
  const res = await getReadOnlyPool().query<{ any: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM pageviews WHERE site_id = $1) AS any",
    [siteId]
  );
  return res.rows[0]?.any ?? false;
}

export interface SitePulse {
  viewsToday: number;
  /** Anything recorded in the last 30 days. */
  alive: boolean;
}

export async function getSitesPulse(): Promise<Record<string, SitePulse>> {
  const res = await getReadOnlyPool().query<{ id: string; views_today: number; alive: boolean }>(
    `SELECT s.id,
       (SELECT COUNT(*)::int FROM pageviews p
        WHERE p.site_id = s.id AND p.ts >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS views_today,
       EXISTS (SELECT 1 FROM pageviews p WHERE p.site_id = s.id AND p.ts >= now() - interval '30 days') AS alive
     FROM sites s`
  );
  return Object.fromEntries(
    res.rows.map((r) => [r.id, { viewsToday: r.views_today, alive: r.alive }])
  );
}

export function clampDays(raw: number | string | undefined): DayWindow {
  if (raw === "24h" || raw === "1" || raw === 1) return 1;
  const n = typeof raw === "string" ? Number.parseInt(raw, 10) : raw;
  if (n === 7 || n === 30 || n === 90) return n;
  return 30;
}

export function normalizeSectionFilter(
  raw?: string,
  sections: SiteSectionConfig[] = []
): PathSectionFilter {
  return normalizeConfiguredSectionFilter(raw, sections);
}

export function normalizeOverviewFilters(
  raw: Record<string, string | undefined> = {}
): OverviewFilters {
  const clean = (v: string | undefined, max = 128): string | undefined => {
    const t = v?.trim();
    return t ? t.slice(0, max) : undefined;
  };
  const out: OverviewFilters = {};
  const source = clean(raw.source);
  const utmSource = clean(raw.utm_source);
  const utmMedium = clean(raw.utm_medium);
  const utmCampaign = clean(raw.utm_campaign);
  const country = clean(raw.country, 16);
  const device = clean(raw.device, 32);
  const browser = clean(raw.browser, 64);
  const os = clean(raw.os, 64);
  const event = clean(raw.event, 64);

  if (source) out.source = source;
  if (utmSource) out.utmSource = utmSource;
  if (utmMedium) out.utmMedium = utmMedium;
  if (utmCampaign) out.utmCampaign = utmCampaign;
  if (country) out.country = country;
  if (device) out.device = device;
  if (browser) out.browser = browser;
  if (os) out.os = os;
  if (event) out.event = event;
  return out;
}

export function hasActiveOverviewFilters(filters: OverviewFilters): boolean {
  return Object.values(filters).some((v) => Boolean(v));
}

function appendOverviewFilters(
  baseParams: unknown[],
  section: PathSectionFilter,
  sections: SiteSectionConfig[],
  filters: OverviewFilters,
  prefix = "p."
): { clause: string; params: unknown[] } {
  const params = [...baseParams];
  const parts: string[] = [];
  const secSql = buildSectionFilterSql(section, sections, params, prefix);
  if (secSql) parts.push(secSql);

  const push = (val: unknown): number => {
    params.push(val);
    return params.length;
  };

  if (filters.country) {
    const idx = push(filters.country);
    parts.push(`AND COALESCE(NULLIF(TRIM(${prefix}country), ''), 'Unknown') = $${idx}`);
  }
  if (filters.device) {
    const idx = push(filters.device);
    parts.push(`AND ${prefix}device = $${idx}`);
  }
  if (filters.browser) {
    const idx = push(filters.browser);
    parts.push(`AND ${prefix}browser = $${idx}`);
  }
  if (filters.os) {
    const idx = push(filters.os);
    parts.push(`AND ${prefix}os = $${idx}`);
  }
  if (filters.utmSource) {
    const idx = push(filters.utmSource);
    parts.push(`AND COALESCE(NULLIF(${prefix}utm_source, ''), '') = $${idx}`);
  }
  if (filters.utmMedium) {
    const idx = push(filters.utmMedium);
    parts.push(`AND COALESCE(NULLIF(${prefix}utm_medium, ''), '') = $${idx}`);
  }
  if (filters.utmCampaign) {
    if (filters.utmCampaign === "(no campaign)") {
      parts.push(`AND NULLIF(${prefix}utm_campaign, '') IS NULL`);
    } else {
      const idx = push(filters.utmCampaign);
      parts.push(`AND NULLIF(${prefix}utm_campaign, '') = $${idx}`);
    }
  }
  if (filters.source) {
    const [keys, names] = sourceAliasParams();
    const kIdx = push(keys);
    const nIdx = push(names);
    const sIdx = push(filters.source);
    parts.push(`AND (${sourceSql(kIdx, nIdx, prefix)}) = $${sIdx}`);
  }
  if (filters.event) {
    const idx = push(filters.event);
    parts.push(
      `AND EXISTS (SELECT 1 FROM events ef WHERE ef.pageview_id = ${prefix}id AND ef.site_id = ${prefix}site_id AND ef.name = $${idx})`
    );
  }

  return { clause: parts.join(" "), params };
}

export async function listDashboardSites(): Promise<DashboardSite[]> {
  const pool = getReadOnlyPool();
  const res = await pool.query<SiteRow>(
    "SELECT id, name, domains, config, share_token FROM sites ORDER BY created_at ASC"
  );
  return res.rows.map(mapSiteRow);
}

export async function getOverviewData(
  siteId: string,
  rawDays: number | string | undefined,
  rawSection: PathSectionFilter,
  filters: OverviewFilters = {}
): Promise<OverviewData | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const nowMs = Date.now();
  const { since, prevSince, prevUntil, buckets } = windowRange(days, nowMs);

  const site = await getSite(siteId);
  if (!site) return null;

  const sections = site.config.sections;
  const section = normalizeSectionFilter(rawSection, sections);
  const outcome = outcomeSql("p.", site.config.readingWpm);
  const readSql = outcome.read;
  const curFilter = appendOverviewFilters([siteId, since], section, sections, filters, "p.");
  const prevFilter = appendOverviewFilters([siteId, prevSince, prevUntil], section, sections, filters, "p.");

  const sourcesBase = [siteId, since, ...sourceAliasParams()];
  const sourcesFilter = appendOverviewFilters(sourcesBase, section, sections, filters, "p.");

  // Custom events join pageviews when section or pageview-level cross-filters are active
  const hasPvScopedFilter =
    section !== "all" ||
    Boolean(
      filters.country ||
        filters.device ||
        filters.browser ||
        filters.os ||
        filters.utmSource ||
        filters.utmMedium ||
        filters.utmCampaign ||
        filters.source
    );

  const buildEventsWhere = () => {
    const base: unknown[] = [siteId, since];
    if (hasPvScopedFilter) {
      const f = appendOverviewFilters(base, section, sections, { ...filters, event: undefined }, "p.");
      const params = [...f.params];
      let extraEventSql = "";
      if (filters.event) {
        params.push(filters.event);
        extraEventSql = ` AND e.name = $${params.length}`;
      }
      return {
        joinSql: "JOIN pageviews p ON p.id = e.pageview_id",
        whereSql: `e.site_id = $1 AND e.ts >= $2 ${f.clause}${extraEventSql}`,
        params,
      };
    }
    const params = [...base];
    let extraEventSql = "";
    if (filters.event) {
      params.push(filters.event);
      extraEventSql = ` AND e.name = $${params.length}`;
    }
    return {
      joinSql: "",
      whereSql: `e.site_id = $1 AND e.ts >= $2${extraEventSql}`,
      params,
    };
  };

  const eventsQueryCfg = buildEventsWhere();
  const activeFilter = appendOverviewFilters([siteId], section, sections, filters, "p.");

  const [
    totalsRes,
    prevTotalsRes,
    sessionsRes,
    prevSessionsRes,
    activeReadersRes,
    dailyRes,
    pagesRes,
    referrersRes,
    countriesRes,
    devicesRes,
    browsersRes,
    osRes,
    eventsRes,
    eventPropsRes,
    campaignsRes,
    entryExitRes,
    rhythmRes,
    readersRes,
  ] = await Promise.all([
    pool.query<{
      views: number;
      visitors: number;
      median_engaged_ms: number;
      median_scroll: number;
      engaged_sample_count: number;
      article_views: number;
      article_reads: number;
      article_skims: number;
    }>(
      `SELECT
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.median} AS median_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.max_scroll) FILTER (WHERE NOT ${outcome.open})), 0)::int AS median_scroll,
         COUNT(*) FILTER (WHERE p.engaged_ms > 0)::int AS engaged_sample_count,
         COUNT(*) FILTER (WHERE ${outcome.article})::int AS article_views,
         COUNT(*) FILTER (WHERE ${readSql})::int AS article_reads,
         COUNT(*) FILTER (WHERE ${outcome.skim})::int AS article_skims
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}`,
      curFilter.params
    ),
    pool.query<{
      views: number;
      visitors: number;
      median_engaged_ms: number;
      article_views: number;
      article_reads: number;
    }>(
      `SELECT
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.median} AS median_engaged_ms,
         COUNT(*) FILTER (WHERE ${outcome.article})::int AS article_views,
         COUNT(*) FILTER (WHERE ${readSql})::int AS article_reads
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 AND p.ts < $3 ${prevFilter.clause}`,
      prevFilter.params
    ),
    pool.query<{ sessions: number }>(
      `WITH ordered AS (
         SELECT
           p.visitor_hash,
           p.ts,
           CASE
             WHEN LAG(p.ts) OVER (PARTITION BY p.visitor_hash ORDER BY p.ts) IS NULL
               OR p.ts - LAG(p.ts) OVER (PARTITION BY p.visitor_hash ORDER BY p.ts) >= interval '30 minutes'
             THEN 1 ELSE 0
           END AS is_new_session
         FROM pageviews p
         WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       )
       SELECT COALESCE(SUM(is_new_session), 0)::int AS sessions FROM ordered`,
      curFilter.params
    ),
    pool.query<{ sessions: number }>(
      `WITH ordered AS (
         SELECT
           p.visitor_hash,
           p.ts,
           CASE
             WHEN LAG(p.ts) OVER (PARTITION BY p.visitor_hash ORDER BY p.ts) IS NULL
               OR p.ts - LAG(p.ts) OVER (PARTITION BY p.visitor_hash ORDER BY p.ts) >= interval '30 minutes'
             THEN 1 ELSE 0
           END AS is_new_session
         FROM pageviews p
         WHERE p.site_id = $1 AND p.ts >= $2 AND p.ts < $3 ${prevFilter.clause}
       )
       SELECT COALESCE(SUM(is_new_session), 0)::int AS sessions FROM ordered`,
      prevFilter.params
    ),
    pool.query<{ hash: string; active: number }>(
      `SELECT p.visitor_hash AS hash, (COUNT(*) OVER ())::int AS active
       FROM pageviews p
       WHERE p.site_id = $1 AND p.updated_at >= now() - interval '5 minutes' ${activeFilter.clause}
       GROUP BY p.visitor_hash
       ORDER BY MAX(p.updated_at) DESC
       LIMIT 5`,
      activeFilter.params
    ),
    pool.query<DailyPoint>(
      `SELECT
         ${bucketSql(days, "p.")} AS day,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY 1`,
      curFilter.params
    ),
    pool.query<{
      path: string;
      title: string | null;
      views: number;
      visitors: number;
      median_engaged_ms: number;
      words: number | null;
      read_count: number;
      skim_count: number;
      left_early_count: number;
    }>(
      `SELECT
         p.path,
         (ARRAY_AGG(p.title ORDER BY p.ts DESC) FILTER (WHERE p.title IS NOT NULL AND p.title <> ''))[1] AS title,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.median} AS median_engaged_ms,
         MAX(p.words)::int AS words,
         COUNT(*) FILTER (WHERE ${readSql})::int AS read_count,
         COUNT(*) FILTER (WHERE ${outcome.skim})::int AS skim_count,
         COUNT(*) FILTER (WHERE ${outcome.left})::int AS left_early_count
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY p.path
       ORDER BY views DESC, p.path ASC
       LIMIT 25`,
      curFilter.params
    ),
    pool.query<SourceRow>(
      `SELECT
         ${sourceSql(3, 4, "p.")} AS name,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${sourcesFilter.clause}
       GROUP BY 1
       ORDER BY visitors DESC, views DESC, name ASC
       LIMIT 10`,
      sourcesFilter.params
    ),
    pool.query<BreakdownRow>(
      `SELECT
         COALESCE(NULLIF(TRIM(p.country), ''), 'Unknown') AS label,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY 1
       ORDER BY views DESC
       LIMIT 12`,
      curFilter.params
    ),
    pool.query<BreakdownRow>(
      `SELECT
         p.device AS label,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY p.device
       ORDER BY views DESC`,
      curFilter.params
    ),
    pool.query<BreakdownRow>(
      `SELECT
         p.browser AS label,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY p.browser
       ORDER BY views DESC
       LIMIT 8`,
      curFilter.params
    ),
    pool.query<BreakdownRow>(
      `SELECT
         p.os AS label,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY p.os
       ORDER BY views DESC
       LIMIT 8`,
      curFilter.params
    ),
    pool.query<{
      name: string;
      count: number;
      unique_views: number;
      sample_props: Record<string, unknown> | null;
    }>(
      `SELECT
         e.name,
         COUNT(*)::int AS count,
         COUNT(DISTINCT e.pageview_id)::int AS unique_views,
         (ARRAY_AGG(e.props ORDER BY e.ts DESC))[1] AS sample_props
       FROM events e
       ${eventsQueryCfg.joinSql}
       WHERE ${eventsQueryCfg.whereSql}
       GROUP BY e.name
       ORDER BY count DESC, e.name ASC
       LIMIT 12`,
      eventsQueryCfg.params
    ),
    pool.query<{
      name: string;
      prop_key: string;
      prop_value: string;
      count: number;
    }>(
      `SELECT name, prop_key, prop_value, count
       FROM (
         SELECT
           e.name,
           kv.key AS prop_key,
           kv.value AS prop_value,
           COUNT(*)::int AS count,
           ROW_NUMBER() OVER (
             PARTITION BY e.name, kv.key ORDER BY COUNT(*) DESC, kv.value ASC
           ) AS value_rank
         FROM events e
         ${eventsQueryCfg.joinSql}
         CROSS JOIN LATERAL jsonb_each_text(e.props) AS kv(key, value)
         WHERE ${eventsQueryCfg.whereSql}
         GROUP BY e.name, kv.key, kv.value
       ) ranked
       WHERE value_rank <= 8
       ORDER BY name ASC, prop_key ASC, count DESC, prop_value ASC`,
      eventsQueryCfg.params
    ),
    pool.query<CampaignRow>(
      `SELECT
         NULLIF(p.utm_source, '') AS source,
         NULLIF(p.utm_medium, '') AS medium,
         NULLIF(p.utm_campaign, '') AS campaign,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
         AND COALESCE(NULLIF(p.utm_source, ''), NULLIF(p.utm_medium, ''), NULLIF(p.utm_campaign, '')) IS NOT NULL
       GROUP BY 1, 2, 3
       ORDER BY visitors DESC, views DESC
       LIMIT 10`,
      curFilter.params
    ),
    pool.query<{
      path: string;
      title: string | null;
      entries: number;
      entry_visitors: number;
      exits: number;
      exit_visitors: number;
    }>(
      `WITH ordered AS (
         SELECT
           p.path,
           p.title,
           p.ts,
           p.visitor_hash,
           (LAG(p.ts) OVER w IS NULL OR p.ts - LAG(p.ts) OVER w >= interval '30 minutes') AS is_entry,
           (LEAD(p.ts) OVER w IS NULL OR LEAD(p.ts) OVER w - p.ts >= interval '30 minutes') AS is_exit
         FROM pageviews p
         WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
         WINDOW w AS (PARTITION BY p.visitor_hash ORDER BY p.ts)
       )
       SELECT
         path,
         (ARRAY_AGG(title ORDER BY ts DESC) FILTER (WHERE title IS NOT NULL AND title <> ''))[1] AS title,
         COUNT(*) FILTER (WHERE is_entry)::int AS entries,
         COUNT(DISTINCT visitor_hash) FILTER (WHERE is_entry)::int AS entry_visitors,
         COUNT(*) FILTER (WHERE is_exit)::int AS exits,
         COUNT(DISTINCT visitor_hash) FILTER (WHERE is_exit)::int AS exit_visitors
       FROM ordered
       GROUP BY path`,
      curFilter.params
    ),
    pool.query<{
      dow: number;
      hour: number;
      views: number;
      article_views: number;
      article_reads: number;
    }>(
      `SELECT
         (EXTRACT(ISODOW FROM p.ts AT TIME ZONE 'UTC')::int - 1) AS dow,
         EXTRACT(HOUR FROM p.ts AT TIME ZONE 'UTC')::int AS hour,
         COUNT(*)::int AS views,
         COUNT(*) FILTER (WHERE ${outcome.article})::int AS article_views,
         COUNT(*) FILTER (WHERE ${readSql})::int AS article_reads
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY 1, 2
       ORDER BY 1 ASC, 2 ASC`,
      curFilter.params
    ),
    pool.query<ReaderSqlRow>(
      `SELECT
         p.visitor_hash AS hash, p.ts, p.path, NULLIF(p.title, '') AS title,
         ${sourceSql(3, 4, "p.")} AS source, p.engaged_ms,
         CASE WHEN ${outcome.read} THEN 'read' WHEN p.reached_end THEN 'skim' ELSE 'left_early' END AS outcome
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 AND ${outcome.article} ${sourcesFilter.clause}
       ORDER BY p.ts DESC
       LIMIT 120`,
      sourcesFilter.params
    ),
  ]);

  // Launch flags only make sense on the whole site, day by day
  let launches: ArticleLaunch[] = [];
  if (days > 1 && section === "all" && !hasActiveOverviewFilters(filters)) {
    const articles = pagesRes.rows.filter((r) => r.words && r.words > 0);
    const firstSeen = await getFirstSeen(siteId, articles.map((r) => r.path));
    launches = articles
      .flatMap((r) => {
        const first = firstSeen.get(r.path);
        return first && first >= since
          ? [{ day: first.toISOString().slice(0, 10), path: r.path, title: r.title }]
          : [];
      })
      .slice(0, LAUNCH_LIMIT);
  }

  // Group event property breakdowns by event name -> key -> values
  const propsByEvent = new Map<string, Map<string, EventPropValueCount[]>>();
  for (const row of eventPropsRes.rows) {
    let keyMap = propsByEvent.get(row.name);
    if (!keyMap) {
      keyMap = new Map();
      propsByEvent.set(row.name, keyMap);
    }
    const list = keyMap.get(row.prop_key) ?? [];
    if (list.length < 8) {
      list.push({ value: row.prop_value, count: row.count });
    }
    keyMap.set(row.prop_key, list);
  }

  const entryExit = entryExitRes.rows;
  const byVisitors = (a: EntryExitRow, b: EntryExitRow) =>
    b.visitors - a.visitors || b.count - a.count || a.path.localeCompare(b.path);
  const entryPages: EntryExitRow[] = entryExit
    .filter((r) => r.entries > 0)
    .map((r) => ({ path: r.path, title: r.title, count: r.entries, visitors: r.entry_visitors }))
    .sort(byVisitors)
    .slice(0, 10);
  const exitPages: EntryExitRow[] = entryExit
    .filter((r) => r.exits > 0)
    .map((r) => ({ path: r.path, title: r.title, count: r.exits, visitors: r.exit_visitors }))
    .sort(byVisitors)
    .slice(0, 10);

  const totalsRow = totalsRes.rows[0];
  const prevRow = prevTotalsRes.rows[0];

  const articleViews = totalsRow?.article_views ?? 0;
  const articleReads = totalsRow?.article_reads ?? 0;
  const articleSkims = totalsRow?.article_skims ?? 0;
  const readRatePct = articleViews > 0 ? Math.round((articleReads / articleViews) * 100) : null;

  const prevArticleViews = prevRow?.article_views ?? 0;
  const prevArticleReads = prevRow?.article_reads ?? 0;
  const prevReadRatePct =
    prevArticleViews > 0 ? Math.round((prevArticleReads / prevArticleViews) * 100) : null;

  return {
    site,
    days,
    section,
    filters,
    windowStartIso: since.toISOString(),
    windowEndIso: new Date(nowMs).toISOString(),
    activeReaders: activeReadersRes.rows[0]?.active ?? 0,
    totals: {
      views: totalsRow?.views ?? 0,
      visitors: totalsRow?.visitors ?? 0,
      sessions: sessionsRes.rows[0]?.sessions ?? 0,
      medianEngagedMs: totalsRow?.median_engaged_ms ?? 0,
      medianScroll: totalsRow?.median_scroll ?? 0,
      engagedSampleCount: totalsRow?.engaged_sample_count ?? 0,
      articleViews,
      articleReads,
      articleSkims,
      readRatePct,
    },
    previousTotals: {
      views: prevRow?.views ?? 0,
      visitors: prevRow?.visitors ?? 0,
      sessions: prevSessionsRes.rows[0]?.sessions ?? 0,
      medianEngagedMs: prevRow?.median_engaged_ms ?? 0,
      articleViews: prevArticleViews,
      articleReads: prevArticleReads,
      readRatePct: prevReadRatePct,
    },
    daily: fillBuckets(buckets, dailyRes.rows),
    launches,
    latestReaders: latestPerVisitor(readersRes.rows, 6),
    hereNow: activeReadersRes.rows.map((r) => r.hash),
    rhythm: rhythmRes.rows.map((r) => ({
      dow: r.dow,
      hour: r.hour,
      views: r.views,
      articleViews: r.article_views,
      articleReads: r.article_reads,
    })),
    topPages: pagesRes.rows.map((r) => ({
      path: r.path,
      title: r.title,
      views: r.views,
      visitors: r.visitors,
      medianEngagedMs: r.median_engaged_ms,
      words: r.words,
      readCount: r.read_count,
      skimCount: r.skim_count,
      leftEarlyCount: r.left_early_count,
    })),
    sources: referrersRes.rows,
    campaigns: campaignsRes.rows,
    entryPages,
    exitPages,
    countries: countriesRes.rows,
    devices: devicesRes.rows,
    browsers: browsersRes.rows,
    operatingSystems: osRes.rows,
    events: eventsRes.rows.map((r) => {
      const keyMap = propsByEvent.get(r.name);
      const propBreakdowns: EventPropBreakdown[] = keyMap
        ? Array.from(keyMap.entries()).map(([key, values]) => ({ key, values }))
        : [];
      return {
        name: r.name,
        count: r.count,
        uniqueViews: r.unique_views,
        sampleProps: r.sample_props,
        propBreakdowns,
      };
    }),
  };
}

export interface ArticleRow extends PageRow {
  previousViews: number;
  /** First recorded visit, or null when it is as old as the tracking itself. */
  firstSeen: string | null;
}

export interface ArticlesListData {
  site: DashboardSite;
  days: DayWindow;
  section: PathSectionFilter;
  articles: ArticleRow[];
  /** Pages without article markup and outside every article section. */
  otherPages: PageRow[];
  totals: OutcomeCounts & { medianEngagedMs: number };
  previousTotals: OutcomeCounts & { medianEngagedMs: number };
}

const ARTICLES_LIMIT = 500;

export async function getArticlesList(
  siteId: string,
  rawDays: number | string | undefined,
  rawSection: PathSectionFilter = "all"
): Promise<ArticlesListData | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const { since, prevSince, prevUntil } = windowRange(days);

  const site = await getSite(siteId);
  if (!site) return null;

  const section = normalizeSectionFilter(rawSection, site.config.sections);
  const outcome = outcomeSql("", site.config.readingWpm);
  // Each query numbers its own parameters
  const scope = (...params: unknown[]) => ({
    params,
    sectionSql: buildSectionFilterSql(section, site.config.sections, params),
    articleSql: buildArticlePredicateSql(site.config, params),
  });
  const rowScope = scope(siteId, since);
  const totalScope = scope(siteId, since, prevSince, prevUntil);

  const rowsSql = `SELECT
       path,
       (ARRAY_AGG(title ORDER BY ts DESC) FILTER (WHERE title IS NOT NULL AND title <> ''))[1] AS title,
       COUNT(*)::int AS views,
       COUNT(DISTINCT visitor_hash)::int AS visitors,
       ${outcome.median} AS median_engaged_ms,
       MAX(words)::int AS words,
       BOOL_OR(${rowScope.articleSql}) AS is_article,
       ${outcome.counts}
     FROM pageviews
     WHERE site_id = $1 AND ts >= $2 ${rowScope.sectionSql}
     GROUP BY path
     ORDER BY is_article DESC, views DESC, path ASC
     LIMIT ${ARTICLES_LIMIT}`;

  const totalsSql = `SELECT
       (ts >= $2) AS current,
       ${outcome.median} AS "medianEngagedMs",
       ${outcome.counts}
     FROM pageviews
     WHERE site_id = $1 AND (ts >= $2 OR (ts >= $3 AND ts < $4)) ${totalScope.sectionSql}
       AND ${totalScope.articleSql}
     GROUP BY 1`;

  const [rowsRes, previousRes, totalsRes] = await Promise.all([
    pool.query<{
      path: string;
      title: string | null;
      views: number;
      visitors: number;
      median_engaged_ms: number;
      words: number | null;
      is_article: boolean;
      articleViews: number;
      reads: number;
      skims: number;
      lefts: number;
    }>(rowsSql, rowScope.params),
    pool.query<{ path: string; views: number }>(
      `SELECT path, COUNT(*)::int AS views
       FROM pageviews
       WHERE site_id = $1 AND ts >= $2 AND ts < $3
       GROUP BY path`,
      [siteId, prevSince, prevUntil]
    ),
    pool.query<OutcomeCounts & { current: boolean; medianEngagedMs: number }>(totalsSql, totalScope.params),
  ]);

  const previousViews = new Map(previousRes.rows.map((r) => [r.path, r.views]));
  const articles = rowsRes.rows.filter((r) => r.is_article);
  const firstSeen = await getFirstSeen(siteId, articles.map((r) => r.path));
  const toPage = (r: (typeof rowsRes.rows)[number]): PageRow => ({
    path: r.path,
    title: r.title,
    views: r.views,
    visitors: r.visitors,
    medianEngagedMs: r.median_engaged_ms,
    words: r.words,
    readCount: r.reads,
    skimCount: r.skims,
    leftEarlyCount: r.lefts,
  });
  const totalsFor = (current: boolean) => {
    const row = totalsRes.rows.find((r) => r.current === current);
    return {
      medianEngagedMs: row?.medianEngagedMs ?? 0,
      articleViews: row?.articleViews ?? 0,
      reads: row?.reads ?? 0,
      skims: row?.skims ?? 0,
      lefts: row?.lefts ?? 0,
    };
  };

  return {
    site,
    days,
    section,
    articles: articles.map((r) => ({
      ...toPage(r),
      previousViews: previousViews.get(r.path) ?? 0,
      firstSeen: firstSeen.get(r.path)?.toISOString() ?? null,
    })),
    otherPages: rowsRes.rows.filter((r) => !r.is_article).map(toPage),
    totals: totalsFor(true),
    previousTotals: totalsFor(false),
  };
}

export async function getArticleDetail(
  siteId: string,
  path: string,
  rawDays: number | string | undefined
): Promise<ArticleDetailData | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const { since, prevSince, prevUntil, buckets } = windowRange(days);

  const site = await getSite(siteId);
  if (!site) return null;

  const outcome = outcomeSql("", site.config.readingWpm);
  const readSql = outcome.read;

  const [summaryRes, previousRes, dailyRes, referrersRes, sectionsRes, readersRes] = await Promise.all([
    pool.query<{
      title: string | null;
      views: number;
      visitors: number;
      words: number | null;
      read_count: number;
      skim_count: number;
      left_early_count: number;
      reached_end_count: number;
      median_engaged_ms: number;
      p75_engaged_ms: number;
      median_scroll: number;
    }>(
      `SELECT
         (ARRAY_AGG(title ORDER BY ts DESC) FILTER (WHERE title IS NOT NULL AND title <> ''))[1] AS title,
         COUNT(*)::int AS views,
         COUNT(DISTINCT visitor_hash)::int AS visitors,
         MAX(words)::int AS words,
         COUNT(*) FILTER (WHERE ${readSql})::int AS read_count,
         COUNT(*) FILTER (WHERE ${outcome.skim})::int AS skim_count,
         COUNT(*) FILTER (WHERE ${outcome.left})::int AS left_early_count,
         COUNT(*) FILTER (WHERE reached_end)::int AS reached_end_count,
         ${outcome.median} AS median_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.75) WITHIN GROUP (ORDER BY engaged_ms) FILTER (WHERE NOT ${outcome.open})), 0)::int AS p75_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY max_scroll) FILTER (WHERE NOT ${outcome.open})), 0)::int AS median_scroll
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3`,
      [siteId, path, since]
    ),
    pool.query<OutcomeCounts & { views: number; visitors: number; medianEngagedMs: number }>(
      `SELECT
         COUNT(*)::int AS views,
         COUNT(DISTINCT visitor_hash)::int AS visitors,
         ${outcome.median} AS "medianEngagedMs",
         ${outcome.counts}
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3 AND ts < $4`,
      [siteId, path, prevSince, prevUntil]
    ),
    pool.query<DailyPoint>(
      `SELECT
         ${bucketSql(days)} AS day,
         COUNT(*)::int AS views,
         COUNT(DISTINCT visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3
       GROUP BY 1`,
      [siteId, path, since]
    ),
    pool.query<SourceRow>(
      `SELECT
         ${sourceSql(4, 5)} AS name,
         COUNT(*)::int AS views,
         COUNT(DISTINCT visitor_hash)::int AS visitors,
         ${outcome.counts}
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3
       GROUP BY 1
       ORDER BY visitors DESC, views DESC, name ASC
       LIMIT 10`,
      [siteId, path, since, ...sourceAliasParams()]
    ),
    pool.query<{
      section_id: string;
      section_order: number;
      title: string | null;
      words: number | null;
      views_with_sections: number;
      engaged_readers: number;
      median_dwell_ms: number;
      p75_dwell_ms: number;
      all_readers_median_ms: number;
    }>(
      `WITH base AS (
         SELECT id, sections
         FROM pageviews
         WHERE site_id = $1 AND path = $2 AND ts >= $3 AND sections IS NOT NULL
       ),
       totals AS (
         SELECT COUNT(*)::int AS views_with_sections FROM base
       ),
       expanded AS (
         SELECT
           e.key AS section_id,
           COALESCE((e.value->>'ms')::int, 0) AS dwell_ms,
           NULLIF(e.value->>'title', '') AS title,
           NULLIF((e.value->>'words')::int, 0) AS words,
           COALESCE((e.value->>'order')::int, 9999) AS ord
         FROM base
         CROSS JOIN LATERAL jsonb_each(base.sections) AS e(key, value)
       )
       SELECT
         section_id,
         MIN(ord)::int AS section_order,
         MAX(title) AS title,
         MAX(words)::int AS words,
         (SELECT views_with_sections FROM totals) AS views_with_sections,
         COUNT(*) FILTER (WHERE dwell_ms > 0)::int AS engaged_readers,
         COALESCE(
           ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY dwell_ms) FILTER (WHERE dwell_ms > 0)),
           0
         )::int AS median_dwell_ms,
         COALESCE(
           ROUND(percentile_cont(0.75) WITHIN GROUP (ORDER BY dwell_ms) FILTER (WHERE dwell_ms > 0)),
           0
         )::int AS p75_dwell_ms,
         COALESCE(
           ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY dwell_ms)),
           0
         )::int AS all_readers_median_ms
       FROM expanded
       GROUP BY section_id
       ORDER BY section_order ASC, section_id ASC`,
      [siteId, path, since]
    ),
    pool.query<ReaderSqlRow>(
      `SELECT
         visitor_hash AS hash, ts, path, NULLIF(title, '') AS title,
         ${sourceSql(4, 5)} AS source, engaged_ms, 'read' AS outcome
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3 AND ${readSql}
       ORDER BY ts DESC
       LIMIT 40`,
      [siteId, path, since, ...sourceAliasParams()]
    ),
  ]);

  const s = summaryRes.rows[0];
  return {
    site,
    path,
    title: s?.title ?? null,
    days,
    summary: {
      views: s?.views ?? 0,
      visitors: s?.visitors ?? 0,
      words: s?.words ?? null,
      readCount: s?.read_count ?? 0,
      skimCount: s?.skim_count ?? 0,
      leftEarlyCount: s?.left_early_count ?? 0,
      reachedEndCount: s?.reached_end_count ?? 0,
      medianEngagedMs: s?.median_engaged_ms ?? 0,
      p75EngagedMs: s?.p75_engaged_ms ?? 0,
      medianScroll: s?.median_scroll ?? 0,
    },
    previous: previousRes.rows[0] ?? {
      views: 0,
      visitors: 0,
      medianEngagedMs: 0,
      articleViews: 0,
      reads: 0,
      skims: 0,
      lefts: 0,
    },
    daily: fillBuckets(buckets, dailyRes.rows),
    latestReaders: latestPerVisitor(readersRes.rows, 5),
    sources: referrersRes.rows,
    sections: sectionsRes.rows.map((r) => ({
      sectionId: r.section_id,
      order: r.section_order,
      title: r.title,
      words: r.words,
      viewsWithSections: r.views_with_sections,
      engagedReaders: r.engaged_readers,
      medianDwellMs: r.median_dwell_ms,
      p75DwellMs: r.p75_dwell_ms,
      allReadersMedianMs: r.all_readers_median_ms,
    })),
  };
}

// ---------------------------------------------------------------------------
// Visitors. A visitor is one daily hash (salt rotates every UTC day, no
// cookies), so a "profile" is one person's day on the site, never longer.

export type ReadingOutcomeLabel = "read" | "skim" | "left_early";

export interface VisitorRow {
  hash: string;
  firstTs: string;
  lastTs: string;
  views: number;
  engagedMs: number;
  reads: number;
  events: number;
  country: string | null;
  device: string;
  browser: string;
  os: string;
  source: string;
  entryPath: string;
  lastPath: string;
}

export interface VisitorPageview {
  id: string;
  ts: string;
  path: string;
  title: string | null;
  source: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  words: number | null;
  engagedMs: number;
  maxScroll: number;
  reachedEnd: boolean;
  /** Null on pages without article markup, and while the page is still open. */
  outcome: ReadingOutcomeLabel | null;
  open: boolean;
}

export interface VisitorEvent {
  pageviewId: string | null;
  ts: string;
  name: string;
  props: Record<string, unknown>;
}

export interface VisitorDetailData {
  site: DashboardSite;
  hash: string;
  country: string | null;
  device: string;
  browser: string;
  os: string;
  pageviews: VisitorPageview[];
  events: VisitorEvent[];
}

async function getSite(siteId: string): Promise<DashboardSite | null> {
  const res = await getReadOnlyPool().query<SiteRow>(
    "SELECT id, name, domains, config, share_token FROM sites WHERE id = $1",
    [siteId]
  );
  const row = res.rows[0];
  return row ? mapSiteRow(row) : null;
}

const VISITORS_EXPORT_LIMIT = 10_000;

/** Every visitor of the window, for the export files. */
export async function getVisitorsList(
  siteId: string,
  rawDays: number | string | undefined,
  rawSection: PathSectionFilter
): Promise<{ site: DashboardSite; days: DayWindow; visitors: VisitorRow[] } | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const { since } = windowRange(days);
  const site = await getSite(siteId);
  if (!site) return null;

  const section = normalizeSectionFilter(rawSection, site.config.sections);
  const readSql = readThresholdSql("", site.config.readingWpm);
  const params: unknown[] = [siteId, since, ...sourceAliasParams()];
  const pvSecClause = buildSectionFilterSql(section, site.config.sections, params);
  const evSecClause = buildSectionFilterSql(section, site.config.sections, params, "p.");

  const res = await pool.query<{
    visitor_hash: string;
    first_ts: Date;
    last_ts: Date;
    views: number;
    engaged_ms: number;
    reads: number;
    events: number;
    country: string | null;
    device: string;
    browser: string;
    os: string;
    source: string;
    entry_path: string;
    last_path: string;
  }>(
    `WITH pv AS (
       SELECT *, ${sourceSql(3, 4)} AS source
       FROM pageviews
       WHERE site_id = $1 AND ts >= $2 ${pvSecClause}
     ),
     v AS (
       SELECT
         visitor_hash,
         MIN(ts) AS first_ts,
         MAX(ts) AS last_ts,
         COUNT(*)::int AS views,
         COALESCE(SUM(engaged_ms), 0)::int AS engaged_ms,
         COUNT(*) FILTER (WHERE ${readSql})::int AS reads,
         (ARRAY_AGG(country ORDER BY ts))[1] AS country,
         (ARRAY_AGG(device ORDER BY ts))[1] AS device,
         (ARRAY_AGG(browser ORDER BY ts))[1] AS browser,
         (ARRAY_AGG(os ORDER BY ts))[1] AS os,
         (ARRAY_AGG(source ORDER BY ts))[1] AS source,
         (ARRAY_AGG(path ORDER BY ts))[1] AS entry_path,
         (ARRAY_AGG(path ORDER BY ts DESC))[1] AS last_path
       FROM pv
       GROUP BY visitor_hash
     ),
     ev AS (
       SELECT p.visitor_hash, COUNT(*)::int AS n
       FROM events e
       JOIN pageviews p ON p.id = e.pageview_id
       WHERE e.site_id = $1 AND e.ts >= $2 ${evSecClause}
       GROUP BY p.visitor_hash
     )
     SELECT v.*, COALESCE(ev.n, 0)::int AS events
     FROM v
     LEFT JOIN ev ON ev.visitor_hash = v.visitor_hash
     ORDER BY v.last_ts DESC
     LIMIT ${VISITORS_EXPORT_LIMIT}`,
    params
  );

  return {
    site,
    days,
    visitors: res.rows.map((r) => ({
      hash: r.visitor_hash,
      firstTs: new Date(r.first_ts).toISOString(),
      lastTs: new Date(r.last_ts).toISOString(),
      views: r.views,
      engagedMs: r.engaged_ms,
      reads: r.reads,
      events: r.events,
      country: r.country,
      device: r.device,
      browser: r.browser,
      os: r.os,
      source: r.source,
      entryPath: r.entry_path,
      lastPath: r.last_path,
    })),
  };
}

export type VisitorKind = "all" | "readers" | "events";

export function normalizeVisitorKind(raw: string | undefined): VisitorKind {
  return raw === "readers" || raw === "events" ? raw : "all";
}

export const VISITORS_PAGE_SIZE = 40;

export interface VisitorTotals {
  visitors: number;
  readers: number;
  withEvents: number;
  pages: number;
  hereNow: number;
}

export interface VisitorPageStep {
  path: string;
  title: string | null;
  outcome: ReadingOutcomeLabel | null;
  open: boolean;
  engagedMs: number;
  ts: string;
}

export interface VisitorCard {
  hash: string;
  lastTs: string;
  live: boolean;
  engagedMs: number;
  pages: VisitorPageStep[];
  events: string[];
  source: string;
  country: string | null;
  browser: string;
  os: string;
}

/** One visitor on the day line, placed at the hour they were last seen. */
export interface DayLinePerson {
  hash: string;
  hour: number;
  read: boolean;
  live: boolean;
  /** Everybody at this hour and on this side of the ground, this person included. */
  total: number;
}

export interface VisitorsPageData {
  site: DashboardSite;
  days: DayWindow;
  section: PathSectionFilter;
  kind: VisitorKind;
  totals: VisitorTotals;
  previous: VisitorTotals;
  cards: VisitorCard[];
  /** Visitors per UTC day for the chosen kind, those here now left out. */
  perDay: Record<string, number>;
  line: { day: string; people: DayLinePerson[] } | null;
}

const DAY_LINE_PER_HOUR = 5;

export async function getVisitorsPage(
  siteId: string,
  rawDays: number | string | undefined,
  rawSection: PathSectionFilter,
  kind: VisitorKind = "all",
  show: number = VISITORS_PAGE_SIZE
): Promise<VisitorsPageData | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const { since, prevSince, prevUntil } = windowRange(days);
  const site = await getSite(siteId);
  if (!site) return null;

  const section = normalizeSectionFilter(rawSection, site.config.sections);
  const outcome = outcomeSql("p.", site.config.readingWpm);
  const limit = Math.min(2_000, Math.max(VISITORS_PAGE_SIZE, Math.floor(show) || 0));

  // One row per visitor. The hash changes every UTC day, so a visitor is one person's day.
  const people = (params: unknown[], until: string) => `
     SELECT
       p.visitor_hash AS hash,
       MAX(p.ts) AS last_ts,
       COUNT(*)::int AS pages,
       BOOL_OR(COALESCE(${outcome.read}, false)) AS reader,
       BOOL_OR(p.updated_at >= now() - interval '5 minutes') AS live,
       BOOL_OR(EXISTS (SELECT 1 FROM events e WHERE e.pageview_id = p.id)) AS acted
     FROM pageviews p
     WHERE p.site_id = $1 AND p.ts >= $2 ${until}
       ${buildSectionFilterSql(section, site.config.sections, params, "p.")}
     GROUP BY p.visitor_hash`;
  const totalsSql = (inner: string) => `WITH v AS (${inner})
     SELECT COUNT(*)::int AS visitors,
       COUNT(*) FILTER (WHERE reader)::int AS readers,
       COUNT(*) FILTER (WHERE acted)::int AS "withEvents",
       COALESCE(SUM(pages), 0)::int AS pages,
       COUNT(*) FILTER (WHERE live)::int AS "hereNow"
     FROM v`;

  const curParams: unknown[] = [siteId, since];
  const curPeople = people(curParams, "");
  const prevParams: unknown[] = [siteId, prevSince, prevUntil];
  const prevPeople = people(prevParams, "AND p.ts < $3");
  const kindSql = kind === "readers" ? "WHERE reader" : kind === "events" ? "WHERE acted" : "";

  const [totalsRes, previousRes, cardsRes, perDayRes, lineRes] = await Promise.all([
    pool.query<VisitorTotals>(totalsSql(curPeople), curParams),
    pool.query<VisitorTotals>(totalsSql(prevPeople), prevParams),
    pool.query<{ hash: string; last_ts: Date; live: boolean }>(
      `WITH v AS (${curPeople})
       SELECT hash, last_ts, live FROM v ${kindSql}
       ORDER BY live DESC, last_ts DESC, hash ASC
       LIMIT ${limit}`,
      curParams
    ),
    pool.query<{ day: string; n: number }>(
      `WITH v AS (${curPeople})
       SELECT to_char(last_ts AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
       FROM v ${kindSql ? `${kindSql} AND` : "WHERE"} NOT live
       GROUP BY 1`,
      curParams
    ),
    pool.query<DayLinePerson & { day: string }>(
      `WITH v AS (${curPeople}),
       latest AS (
         SELECT *, last_ts AT TIME ZONE 'UTC' AS at, (reader AND NOT live) AS below
         FROM v
         WHERE (last_ts AT TIME ZONE 'UTC')::date = (SELECT MAX(last_ts AT TIME ZONE 'UTC')::date FROM v)
       ),
       placed AS (
         SELECT *, EXTRACT(HOUR FROM at)::int AS hour,
           ROW_NUMBER() OVER (PARTITION BY EXTRACT(HOUR FROM at), below ORDER BY at ASC, hash ASC) AS nth,
           (COUNT(*) OVER (PARTITION BY EXTRACT(HOUR FROM at), below))::int AS total
         FROM latest
       )
       SELECT to_char(at, 'YYYY-MM-DD') AS day, hash, hour, reader AS read, live, total
       FROM placed
       WHERE nth <= ${DAY_LINE_PER_HOUR}
       ORDER BY hour ASC, at ASC`,
      curParams
    ),
  ]);

  const hashes = cardsRes.rows.map((r) => r.hash);
  const stepParams: unknown[] = [siteId, since, ...sourceAliasParams(), hashes];
  const stepSection = buildSectionFilterSql(section, site.config.sections, stepParams, "p.");
  const [stepsRes, eventsRes] =
    hashes.length === 0
      ? [{ rows: [] }, { rows: [] }]
      : await Promise.all([
          pool.query<{
            hash: string;
            ts: Date;
            path: string;
            title: string | null;
            source: string;
            country: string | null;
            browser: string;
            os: string;
            engaged_ms: number;
            open: boolean;
            outcome: ReadingOutcomeLabel | null;
          }>(
            `SELECT
               p.visitor_hash AS hash, p.ts, p.path, NULLIF(p.title, '') AS title,
               ${sourceSql(3, 4, "p.")} AS source, p.country, p.browser, p.os, p.engaged_ms,
               ${outcome.open} AS open,
               CASE
                 WHEN ${outcome.read} THEN 'read'
                 WHEN ${outcome.skim} THEN 'skim'
                 WHEN ${outcome.left} THEN 'left_early'
               END AS outcome
             FROM pageviews p
             WHERE p.site_id = $1 AND p.ts >= $2 AND p.visitor_hash = ANY($5::text[]) ${stepSection}
             ORDER BY p.ts ASC`,
            stepParams
          ),
          pool.query<{ hash: string; name: string }>(
            `SELECT p.visitor_hash AS hash, e.name
             FROM events e
             JOIN pageviews p ON p.id = e.pageview_id
             WHERE e.site_id = $1 AND p.ts >= $2 AND p.visitor_hash = ANY($3::text[])
             GROUP BY p.visitor_hash, e.name
             ORDER BY MIN(e.ts) ASC`,
            [siteId, since, hashes]
          ),
        ]);

  const steps = new Map<string, (typeof stepsRes.rows)[number][]>();
  for (const row of stepsRes.rows) {
    const list = steps.get(row.hash);
    if (list) list.push(row);
    else steps.set(row.hash, [row]);
  }
  const eventNames = new Map<string, string[]>();
  for (const row of eventsRes.rows) {
    eventNames.set(row.hash, [...(eventNames.get(row.hash) ?? []), row.name]);
  }

  const none: VisitorTotals = { visitors: 0, readers: 0, withEvents: 0, pages: 0, hereNow: 0 };
  const lineDay = lineRes.rows[0]?.day;
  return {
    site,
    days,
    section,
    kind,
    totals: totalsRes.rows[0] ?? none,
    previous: previousRes.rows[0] ?? none,
    cards: cardsRes.rows.flatMap((r) => {
      const list = steps.get(r.hash);
      const first = list?.[0];
      if (!list || !first) return [];
      return [
        {
          hash: r.hash,
          lastTs: new Date(r.last_ts).toISOString(),
          live: r.live,
          engagedMs: list.reduce((sum, p) => sum + p.engaged_ms, 0),
          pages: list.map((p) => ({
            path: p.path,
            title: p.title,
            outcome: p.outcome,
            open: p.open,
            engagedMs: p.engaged_ms,
            ts: new Date(p.ts).toISOString(),
          })),
          events: eventNames.get(r.hash) ?? [],
          source: first.source,
          country: first.country,
          browser: first.browser,
          os: first.os,
        },
      ];
    }),
    perDay: Object.fromEntries(perDayRes.rows.map((r) => [r.day, r.n])),
    line: lineDay
      ? {
          day: lineDay,
          people: lineRes.rows.map(({ hash, hour, read, live, total }) => ({
            hash,
            hour,
            read,
            live,
            total,
          })),
        }
      : null,
  };
}

export async function getVisitorDetail(
  siteId: string,
  hash: string
): Promise<VisitorDetailData | null> {
  const pool = getReadOnlyPool();
  const site = await getSite(siteId);
  if (!site) return null;

  const readSql = readThresholdSql("", site.config.readingWpm);
  const [pvRes, evRes] = await Promise.all([
    pool.query<{
      id: string;
      ts: Date;
      path: string;
      title: string | null;
      source: string;
      utm_source: string | null;
      utm_medium: string | null;
      utm_campaign: string | null;
      country: string | null;
      device: string;
      browser: string;
      os: string;
      words: number | null;
      engaged_ms: number;
      max_scroll: number;
      reached_end: boolean;
      is_read: boolean;
      open: boolean;
    }>(
      `SELECT
         id, ts, path, NULLIF(title, '') AS title, ${sourceSql(3, 4)} AS source,
         NULLIF(utm_source, '') AS utm_source,
         NULLIF(utm_medium, '') AS utm_medium,
         NULLIF(utm_campaign, '') AS utm_campaign,
         country, device, browser, os, words, engaged_ms, max_scroll, reached_end,
         COALESCE(${readSql}, false) AS is_read,
         ${openVisitSql()} AS open
       FROM pageviews
       WHERE site_id = $1 AND visitor_hash = $2
       ORDER BY ts ASC
       LIMIT 500`,
      [siteId, hash, ...sourceAliasParams()]
    ),
    pool.query<{
      pageview_id: string | null;
      ts: Date;
      name: string;
      props: Record<string, unknown> | null;
    }>(
      `SELECT e.pageview_id, e.ts, e.name, e.props
       FROM events e
       JOIN pageviews p ON p.id = e.pageview_id
       WHERE e.site_id = $1 AND p.visitor_hash = $2
       ORDER BY e.ts ASC
       LIMIT 1000`,
      [siteId, hash]
    ),
  ]);

  const first = pvRes.rows[0];
  if (!first) return null;

  return {
    site,
    hash,
    country: first.country,
    device: first.device,
    browser: first.browser,
    os: first.os,
    pageviews: pvRes.rows.map((r) => ({
      id: r.id,
      ts: new Date(r.ts).toISOString(),
      path: r.path,
      title: r.title,
      source: r.source,
      utmSource: r.utm_source,
      utmMedium: r.utm_medium,
      utmCampaign: r.utm_campaign,
      words: r.words,
      engagedMs: r.engaged_ms,
      maxScroll: r.max_scroll,
      reachedEnd: r.reached_end,
      open: r.open,
      outcome:
        r.words && r.words > 0 && !r.open
          ? r.is_read
            ? "read"
            : r.reached_end
              ? "skim"
              : "left_early"
          : null,
    })),
    events: evRes.rows.map((r) => ({
      pageviewId: r.pageview_id,
      ts: new Date(r.ts).toISOString(),
      name: r.name,
      props: r.props ?? {},
    })),
  };
}

export interface CommandPalettePageItem {
  path: string;
  title: string | null;
  views: number;
  isArticle: boolean;
}

export interface CommandPaletteVisitorItem {
  hash: string;
  lastTs: string;
}

/** The latest visitors of the last 30 days, so the palette can find one by name. */
export async function getCommandPaletteVisitors(
  siteId: string
): Promise<CommandPaletteVisitorItem[]> {
  const res = await getReadOnlyPool().query<{ hash: string; last_ts: Date }>(
    `SELECT visitor_hash AS hash, MAX(ts) AS last_ts
     FROM pageviews
     WHERE site_id = $1 AND ts >= now() - interval '30 days'
     GROUP BY visitor_hash
     ORDER BY last_ts DESC
     LIMIT 400`,
    [siteId]
  );
  return res.rows.map((r) => ({ hash: r.hash, lastTs: new Date(r.last_ts).toISOString() }));
}

export async function getCommandPaletteItems(
  siteId: string
): Promise<CommandPalettePageItem[]> {
  const pool = getReadOnlyPool();
  const site = await getSite(siteId);
  if (!site) return [];

  const since = new Date(Date.now() - 90 * 86_400_000);
  const res = await pool.query<{
    path: string;
    title: string | null;
    views: number;
    words: number | null;
  }>(
    `SELECT
       path,
       (ARRAY_AGG(title ORDER BY ts DESC) FILTER (WHERE title IS NOT NULL AND title <> ''))[1] AS title,
       COUNT(*)::int AS views,
       MAX(words)::int AS words
     FROM pageviews
     WHERE site_id = $1 AND ts >= $2
     GROUP BY path
     ORDER BY views DESC, path ASC
     LIMIT 40`,
    [siteId, since]
  );

  return res.rows.map((r) => ({
    path: r.path,
    title: r.title,
    views: r.views,
    isArticle: Boolean((r.words && r.words > 0) || isArticlePath(r.path, site.config)),
  }));
}
