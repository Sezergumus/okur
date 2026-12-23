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

export interface DailyPoint {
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

export interface SourceRow {
  name: string;
  views: number;
  visitors: number;
}

export interface CampaignRow {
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

export interface BreakdownRow {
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
    readRatePct: number | null;
  };
  daily: DailyPoint[];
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
  daily: DailyPoint[];
  sources: SourceRow[];
  sections: SectionDwellRow[];
}

function readThresholdSql(prefix = "", readingWpm: number = DEFAULT_READING_WPM): string {
  const safeWpm = clampReadingWpm(readingWpm);
  return `${prefix}reached_end AND ${prefix}words IS NOT NULL AND ${prefix}words > 0 AND ${prefix}engaged_ms >= ((${READ_FRACTION} * ${prefix}words * 60000.0) / ${safeWpm}.0)`;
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
  const windowMs = days * 86_400_000;
  const since = new Date(nowMs - windowMs);
  const prevSince = new Date(nowMs - windowMs * 2);

  const site = await getSite(siteId);
  if (!site) return null;

  const sections = site.config.sections;
  const section = normalizeSectionFilter(rawSection, sections);
  const readSql = readThresholdSql("p.", site.config.readingWpm);
  const curFilter = appendOverviewFilters([siteId, since], section, sections, filters, "p.");
  const prevFilter = appendOverviewFilters([siteId, prevSince, since], section, sections, filters, "p.");

  // Time series query: 24 UTC hours when days === 1, otherwise UTC calendar days
  const seriesQuery =
    days === 1
      ? (() => {
          const f = appendOverviewFilters([siteId, since], section, sections, filters, "p.");
          return {
            sql: `WITH calendar AS (
               SELECT generate_series(
                 date_trunc('hour', timezone('UTC', now())) - interval '23 hours',
                 date_trunc('hour', timezone('UTC', now())),
                 interval '1 hour'
               ) AS bucket
             ),
             agg AS (
               SELECT
                 date_trunc('hour', p.ts AT TIME ZONE 'UTC') AS bucket,
                 COUNT(*)::int AS views,
                 COUNT(DISTINCT p.visitor_hash)::int AS visitors
               FROM pageviews p
               WHERE p.site_id = $1 AND p.ts >= $2 ${f.clause}
               GROUP BY 1
             )
             SELECT
               to_char(c.bucket, 'YYYY-MM-DD"T"HH24:00"Z"') AS day,
               COALESCE(a.views, 0)::int AS views,
               COALESCE(a.visitors, 0)::int AS visitors
             FROM calendar c
             LEFT JOIN agg a ON a.bucket = c.bucket
             ORDER BY c.bucket ASC`,
            params: f.params,
          };
        })()
      : (() => {
          const f = appendOverviewFilters([siteId, days, since], section, sections, filters, "p.");
          return {
            sql: `WITH calendar AS (
               SELECT generate_series(
                 (timezone('UTC', now())::date - ($2::int - 1)),
                 timezone('UTC', now())::date,
                 interval '1 day'
               )::date AS day
             ),
             agg AS (
               SELECT
                 (p.ts AT TIME ZONE 'UTC')::date AS day,
                 COUNT(*)::int AS views,
                 COUNT(DISTINCT p.visitor_hash)::int AS visitors
               FROM pageviews p
               WHERE p.site_id = $1 AND p.ts >= $3 ${f.clause}
               GROUP BY 1
             )
             SELECT
               to_char(c.day, 'YYYY-MM-DD') AS day,
               COALESCE(a.views, 0)::int AS views,
               COALESCE(a.visitors, 0)::int AS visitors
             FROM calendar c
             LEFT JOIN agg a ON a.day = c.day
             ORDER BY c.day ASC`,
            params: f.params,
          };
        })();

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
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.engaged_ms)), 0)::int AS median_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.max_scroll)), 0)::int AS median_scroll,
         COUNT(*) FILTER (WHERE p.engaged_ms > 0)::int AS engaged_sample_count,
         COUNT(*) FILTER (WHERE p.words IS NOT NULL AND p.words > 0)::int AS article_views,
         COUNT(*) FILTER (WHERE ${readSql})::int AS article_reads,
         COUNT(*) FILTER (WHERE p.words IS NOT NULL AND p.words > 0 AND p.reached_end AND NOT (${readSql}))::int AS article_skims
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
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.engaged_ms)), 0)::int AS median_engaged_ms,
         COUNT(*) FILTER (WHERE p.words IS NOT NULL AND p.words > 0)::int AS article_views,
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
    pool.query<{ active: number }>(
      `SELECT COUNT(DISTINCT p.visitor_hash)::int AS active
       FROM pageviews p
       WHERE p.site_id = $1 AND p.updated_at >= now() - interval '5 minutes' ${activeFilter.clause}`,
      activeFilter.params
    ),
    pool.query<{ day: string; views: number; visitors: number }>(
      seriesQuery.sql,
      seriesQuery.params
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
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.engaged_ms)), 0)::int AS median_engaged_ms,
         MAX(p.words)::int AS words,
         COUNT(*) FILTER (WHERE ${readSql})::int AS read_count,
         COUNT(*) FILTER (WHERE p.reached_end AND NOT (${readSql}))::int AS skim_count,
         COUNT(*) FILTER (WHERE NOT p.reached_end)::int AS left_early_count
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
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
    pool.query<{
      source: string | null;
      medium: string | null;
      campaign: string | null;
      views: number;
      visitors: number;
    }>(
      `SELECT
         NULLIF(p.utm_source, '') AS source,
         NULLIF(p.utm_medium, '') AS medium,
         NULLIF(p.utm_campaign, '') AS campaign,
         COUNT(*)::int AS views,
         COUNT(DISTINCT p.visitor_hash)::int AS visitors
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
         COUNT(*) FILTER (WHERE p.words IS NOT NULL AND p.words > 0)::int AS article_views,
         COUNT(*) FILTER (WHERE ${readSql})::int AS article_reads
       FROM pageviews p
       WHERE p.site_id = $1 AND p.ts >= $2 ${curFilter.clause}
       GROUP BY 1, 2
       ORDER BY 1 ASC, 2 ASC`,
      curFilter.params
    ),
  ]);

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
      readRatePct: prevReadRatePct,
    },
    daily: dailyRes.rows,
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

export async function getArticlesList(
  siteId: string,
  rawDays: number | string | undefined
): Promise<{ site: DashboardSite; days: DayWindow; articles: PageRow[] } | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const since = new Date(Date.now() - days * 86_400_000);

  const site = await getSite(siteId);
  if (!site) return null;

  const readSql = readThresholdSql("", site.config.readingWpm);
  const params: unknown[] = [siteId, since];
  const articlePredSql = buildArticlePredicateSql(site.config, params);
  const res = await pool.query<{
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
       path,
       (ARRAY_AGG(title ORDER BY ts DESC) FILTER (WHERE title IS NOT NULL AND title <> ''))[1] AS title,
       COUNT(*)::int AS views,
       COUNT(DISTINCT visitor_hash)::int AS visitors,
       COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY engaged_ms)), 0)::int AS median_engaged_ms,
       MAX(words)::int AS words,
       COUNT(*) FILTER (WHERE ${readSql})::int AS read_count,
       COUNT(*) FILTER (WHERE reached_end AND NOT (${readSql}))::int AS skim_count,
       COUNT(*) FILTER (WHERE NOT reached_end)::int AS left_early_count
     FROM pageviews
     WHERE site_id = $1 AND ts >= $2 AND ${articlePredSql}
     GROUP BY path
     ORDER BY views DESC, path ASC
     LIMIT 100`,
    params
  );

  return {
    site,
    days,
    articles: res.rows.map((r) => ({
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
  };
}

export async function getArticleDetail(
  siteId: string,
  path: string,
  rawDays: number | string | undefined
): Promise<ArticleDetailData | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const since = new Date(Date.now() - days * 86_400_000);

  const site = await getSite(siteId);
  if (!site) return null;

  const readSql = readThresholdSql("", site.config.readingWpm);

  const dailyPromise =
    days === 1
      ? pool.query<{ day: string; views: number; visitors: number }>(
          `WITH calendar AS (
             SELECT generate_series(
               date_trunc('hour', timezone('UTC', now())) - interval '23 hours',
               date_trunc('hour', timezone('UTC', now())),
               interval '1 hour'
             ) AS bucket
           ),
           agg AS (
             SELECT
               date_trunc('hour', ts AT TIME ZONE 'UTC') AS bucket,
               COUNT(*)::int AS views,
               COUNT(DISTINCT visitor_hash)::int AS visitors
             FROM pageviews
             WHERE site_id = $1 AND path = $2 AND ts >= $3
             GROUP BY 1
           )
           SELECT
             to_char(c.bucket, 'YYYY-MM-DD"T"HH24:00"Z"') AS day,
             COALESCE(a.views, 0)::int AS views,
             COALESCE(a.visitors, 0)::int AS visitors
           FROM calendar c
           LEFT JOIN agg a ON a.bucket = c.bucket
           ORDER BY c.bucket ASC`,
          [siteId, path, since]
        )
      : pool.query<{ day: string; views: number; visitors: number }>(
          `WITH calendar AS (
             SELECT generate_series(
               (timezone('UTC', now())::date - ($3::int - 1)),
               timezone('UTC', now())::date,
               interval '1 day'
             )::date AS day
           ),
           agg AS (
             SELECT
               (ts AT TIME ZONE 'UTC')::date AS day,
               COUNT(*)::int AS views,
               COUNT(DISTINCT visitor_hash)::int AS visitors
             FROM pageviews
             WHERE site_id = $1 AND path = $2 AND ts >= $4
             GROUP BY 1
           )
           SELECT
             to_char(c.day, 'YYYY-MM-DD') AS day,
             COALESCE(a.views, 0)::int AS views,
             COALESCE(a.visitors, 0)::int AS visitors
           FROM calendar c
           LEFT JOIN agg a ON a.day = c.day
           ORDER BY c.day ASC`,
          [siteId, path, days, since]
        );

  const [summaryRes, dailyRes, referrersRes, sectionsRes] = await Promise.all([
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
         COUNT(*) FILTER (WHERE reached_end AND NOT (${readSql}))::int AS skim_count,
         COUNT(*) FILTER (WHERE NOT reached_end)::int AS left_early_count,
         COUNT(*) FILTER (WHERE reached_end)::int AS reached_end_count,
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY engaged_ms)), 0)::int AS median_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.75) WITHIN GROUP (ORDER BY engaged_ms)), 0)::int AS p75_engaged_ms,
         COALESCE(ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY max_scroll)), 0)::int AS median_scroll
       FROM pageviews
       WHERE site_id = $1 AND path = $2 AND ts >= $3`,
      [siteId, path, since]
    ),
    dailyPromise,
    pool.query<SourceRow>(
      `SELECT
         ${sourceSql(4, 5)} AS name,
         COUNT(*)::int AS views,
         COUNT(DISTINCT visitor_hash)::int AS visitors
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
    daily: dailyRes.rows,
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
  outcome: ReadingOutcomeLabel | null;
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

export async function getVisitorsList(
  siteId: string,
  rawDays: number | string | undefined,
  rawSection: PathSectionFilter
): Promise<{ site: DashboardSite; days: DayWindow; visitors: VisitorRow[] } | null> {
  const pool = getReadOnlyPool();
  const days = clampDays(rawDays);
  const since = new Date(Date.now() - days * 86_400_000);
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
     LIMIT 100`,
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
    }>(
      `SELECT
         id, ts, path, NULLIF(title, '') AS title, ${sourceSql(3, 4)} AS source,
         NULLIF(utm_source, '') AS utm_source,
         NULLIF(utm_medium, '') AS utm_medium,
         NULLIF(utm_campaign, '') AS utm_campaign,
         country, device, browser, os, words, engaged_ms, max_scroll, reached_end,
         COALESCE(${readSql}, false) AS is_read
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
      outcome:
        r.words && r.words > 0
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
