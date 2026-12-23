// SPDX-License-Identifier: AGPL-3.0-only
import { X } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomEventsPanel } from "@/components/dashboard/CustomEventsPanel";
import { DailyTrafficChart, type ChartHighlightBand } from "@/components/dashboard/DailyTrafficChart";
import { EmptyMascot } from "@/components/dashboard/EmptyMascot";
import {
  BrowserIcon,
  CountryFlag,
  DeviceIcon,
  deviceLabel,
  OsIcon,
  SourceIcon,
} from "@/components/dashboard/icons";
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import { RankedList, type RankedRow } from "@/components/dashboard/RankedList";
import { ReadingRhythmHeatmap } from "@/components/dashboard/ReadingRhythmHeatmap";
import { TabbedPanel } from "@/components/dashboard/TabbedPanel";
import {
  clampDays,
  getOverviewData,
  hasActiveOverviewFilters,
  listDashboardSites,
  normalizeOverviewFilters,
  normalizeSectionFilter,
  type BreakdownRow,
  type DayWindow,
  type OverviewFilters,
  type PathSectionFilter,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { countryName, firstParam } from "@/lib/format";
import { formatDuration } from "@/lib/reading";

export const dynamic = "force-dynamic";

interface OverviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function articleHref(siteId: string, path: string, days: DayWindow): string {
  return `/dashboard/article?site=${encodeURIComponent(siteId)}&path=${encodeURIComponent(path)}&days=${days}`;
}

function DeltaBadge({
  current,
  previous,
  unit = "pct",
}: {
  current: number | null;
  previous: number | null;
  unit?: "pct" | "pt";
}) {
  if (current === null || previous === null) return null;
  if (unit === "pt") {
    const diff = current - previous;
    const trend = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
    const sign = diff > 0 ? "+" : "";
    return (
      <span className="okur-delta" data-trend={trend} title={`Previous window: ${previous}%`}>
        {sign}
        {diff} pt
      </span>
    );
  }
  if (previous <= 0) {
    if (current <= 0) return null;
    return (
      <span className="okur-delta" data-trend="up" title="Zero in previous window">
        new
      </span>
    );
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  const trend = pct > 0 ? "up" : pct < 0 ? "down" : "flat";
  const sign = pct > 0 ? "+" : "";
  return (
    <span className="okur-delta" data-trend={trend} title={`Previous window: ${previous.toLocaleString()}`}>
      {sign}
      {pct}%
    </span>
  );
}

function buildOverviewHref(
  siteId: string,
  days: DayWindow,
  section: PathSectionFilter,
  filters: OverviewFilters,
  patch: Partial<Record<keyof OverviewFilters, string | undefined>>
): string {
  const merged: OverviewFilters = { ...filters, ...patch };
  const q = new URLSearchParams();
  q.set("site", siteId);
  q.set("days", String(days));
  if (section !== "all") q.set("section", section);
  if (merged.source) q.set("source", merged.source);
  if (merged.utmSource) q.set("utm_source", merged.utmSource);
  if (merged.utmMedium) q.set("utm_medium", merged.utmMedium);
  if (merged.utmCampaign) q.set("utm_campaign", merged.utmCampaign);
  if (merged.country) q.set("country", merged.country);
  if (merged.device) q.set("device", merged.device);
  if (merged.browser) q.set("browser", merged.browser);
  if (merged.os) q.set("os", merged.os);
  if (merged.event) q.set("event", merged.event);
  return `/dashboard?${q.toString()}`;
}

export default async function DashboardOverviewPage({ searchParams }: OverviewPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const days = clampDays(firstParam(params.days));
  const rawSection = firstParam(params.section);
  const filters = normalizeOverviewFilters({
    source: firstParam(params.source),
    utm_source: firstParam(params.utm_source),
    utm_medium: firstParam(params.utm_medium),
    utm_campaign: firstParam(params.utm_campaign),
    country: firstParam(params.country),
    device: firstParam(params.device),
    browser: firstParam(params.browser),
    os: firstParam(params.os),
    event: firstParam(params.event),
  });

  let sites;
  try {
    sites = await listDashboardSites();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database connection failed.";
    return (
      <>
        <PageToolbar title="Read-only database connection required" showDays={false} />
        <section className="okur-block">
          <EmptyMascot size="lg" title="Waiting for local PostgreSQL">
            <p className="okur-muted">{message}</p>
            <pre className="okur-code" style={{ textAlign: "left", marginTop: 14 }}>
{`# Start local Postgres with the okur_reader read-only role
docker compose up -d
cp .env.example apps/collector/.env.local
pnpm db:migrate
pnpm db:seed-demo`}
            </pre>
          </EmptyMascot>
        </section>
      </>
    );
  }

  if (sites.length === 0) {
    return (
      <>
        <PageToolbar title="No sites configured" showDays={false} />
        <EmptyMascot size="lg" title="Add your first site">
          <p className="okur-muted" style={{ marginTop: 0 }}>
            Add a site in the dashboard, sync <code className="okur-mono">okur.yml</code> via{" "}
            <code className="okur-mono">pnpm site:sync</code>, or run{" "}
            <code className="okur-mono">pnpm db:seed-demo</code> to explore sample data.
          </p>
          <Link href="/dashboard/sites" className="okur-btn okur-btn-primary" style={{ marginTop: 8 }}>
            Open Sites &amp; Setup
          </Link>
        </EmptyMascot>
      </>
    );
  }

  const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0]!;
  const section = normalizeSectionFilter(rawSection, activeSite.config.sections);
  const data = await getOverviewData(activeSite.id, days, section, filters);
  if (!data) {
    notFound();
  }

  if (data.totals.views === 0 && !hasActiveOverviewFilters(filters) && section === "all") {
    return (
      <>
        <PageToolbar
          eyebrow={activeSite.domains[0] ?? activeSite.id}
          title="Overview"
          days={days}
          section={section}
          sections={activeSite.config.sections}
        />
        <EmptyMascot size="lg" title="No visits in this window yet">
          <p className="okur-muted" style={{ marginTop: 0 }}>
            Install the tracker snippet on {activeSite.domains[0] ?? activeSite.name}, then send a
            test hit to confirm the collector accepts it. If the site already had traffic, try a
            longer window.
          </p>
          <Link
            href={`/dashboard/sites?site=${encodeURIComponent(activeSite.id)}`}
            className="okur-btn okur-btn-primary"
            style={{ marginTop: 8 }}
          >
            Install and verify
          </Link>
        </EmptyMascot>
      </>
    );
  }

  const toggleFilterHref = (key: keyof OverviewFilters, val: string) =>
    buildOverviewHref(activeSite.id, days, section, filters, {
      [key]: filters[key] === val ? undefined : val,
    });

  const breakdownRows = (
    rows: BreakdownRow[],
    filterKey: keyof OverviewFilters,
    icon: (label: string) => React.ReactNode,
    label: (raw: string) => string = (raw) => raw
  ): RankedRow[] =>
    rows.map((r) => ({
      key: r.label,
      icon: icon(r.label),
      label: label(r.label),
      href: toggleFilterHref(filterKey, r.label),
      actionKind: "filter",
      active: filters[filterKey] === r.label,
      values: [r.visitors.toLocaleString(), r.views.toLocaleString()],
      bar: r.visitors,
    }));

  const pageRows: RankedRow[] = data.topPages.map((p) => {
    const outcomes = p.readCount + p.skimCount + p.leftEarlyCount;
    const isArticle = p.words !== null && p.words > 0 && outcomes > 0;
    const readPct = isArticle ? Math.round((p.readCount / outcomes) * 100) : 0;
    const skimPct = isArticle ? Math.round((p.skimCount / outcomes) * 100) : 0;
    const leftPct = isArticle ? Math.max(0, 100 - readPct - skimPct) : 0;
    const readBadge = isArticle ? (
      <span className="okur-inline-outcome">
        <span
          className="okur-micro-bar"
          aria-hidden="true"
          title={`Read ${readPct}% · Skimmed ${skimPct}% · Left ${leftPct}%`}
        >
          <span className="seg-read" style={{ width: `${readPct}%` }} />
          <span className="seg-skim" style={{ width: `${skimPct}%` }} />
          <span className="seg-left" style={{ width: `${leftPct}%` }} />
        </span>
        <span className="okur-mark">{readPct}% read</span>
      </span>
    ) : null;

    return {
      key: p.path,
      label: p.title ? (
        <span className="okur-serif-row-title">{p.title}</span>
      ) : (
        <span className="okur-mono">{p.path}</span>
      ),
      sub: p.title ? (
        <span className="okur-ranked-meta-inline">
          <span>{p.path}</span>
          {readBadge}
        </span>
      ) : (
        readBadge ?? undefined
      ),
      href: articleHref(activeSite.id, p.path, days),
      actionKind: "navigate",
      values: [
        p.visitors.toLocaleString(),
        p.views.toLocaleString(),
        formatDuration(p.medianEngagedMs),
      ],
      bar: p.visitors,
    };
  });

  const entryExitRows = (rows: typeof data.entryPages): RankedRow[] =>
    rows.map((r) => ({
      key: r.path,
      label: r.title ? (
        <span className="okur-serif-row-title">{r.title}</span>
      ) : (
        <span className="okur-mono">{r.path}</span>
      ),
      sub: r.title ? r.path : undefined,
      href: articleHref(activeSite.id, r.path, days),
      actionKind: "navigate",
      values: [r.visitors.toLocaleString(), r.count.toLocaleString()],
      bar: r.visitors,
    }));

  const sourceRows: RankedRow[] = data.sources.map((s) => ({
    key: s.name,
    icon: <SourceIcon source={s.name} />,
    label: s.name,
    href: toggleFilterHref("source", s.name),
    actionKind: "filter",
    active: filters.source === s.name,
    values: [s.visitors.toLocaleString(), s.views.toLocaleString()],
    bar: s.visitors,
  }));

  const campaignRows: RankedRow[] = data.campaigns.map((c, i) => {
    const campVal = c.campaign ?? "(no campaign)";
    const isMatched =
      filters.utmCampaign === campVal &&
      (c.source ? filters.utmSource === c.source : !filters.utmSource);
    const href = buildOverviewHref(
      activeSite.id,
      days,
      section,
      filters,
      isMatched
        ? { utmCampaign: undefined, utmSource: undefined, utmMedium: undefined }
        : {
            utmCampaign: campVal,
            utmSource: c.source ?? undefined,
            utmMedium: c.medium ?? undefined,
          }
    );

    return {
      key: `${c.source}-${c.medium}-${c.campaign}-${i}`,
      label: c.campaign ?? <span className="okur-muted">(no campaign)</span>,
      sub: [c.source, c.medium].filter(Boolean).join(" / ") || undefined,
      href,
      actionKind: "filter",
      active: isMatched,
      values: [c.visitors.toLocaleString(), c.views.toLocaleString()],
      bar: c.visitors,
    };
  });

  const activeChips: Array<{ key: string; label: string; clearHref: string }> = [];
  if (filters.source) {
    activeChips.push({
      key: "source",
      label: `Source: ${filters.source}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { source: undefined }),
    });
  }
  if (filters.utmCampaign || filters.utmSource || filters.utmMedium) {
    const parts = [filters.utmCampaign, filters.utmSource, filters.utmMedium].filter(Boolean).join(" · ");
    activeChips.push({
      key: "utm",
      label: `Campaign: ${parts}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, {
        utmCampaign: undefined,
        utmSource: undefined,
        utmMedium: undefined,
      }),
    });
  }
  if (filters.country) {
    activeChips.push({
      key: "country",
      label: `Country: ${countryName(filters.country)}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { country: undefined }),
    });
  }
  if (filters.device) {
    activeChips.push({
      key: "device",
      label: `Device: ${deviceLabel(filters.device)}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { device: undefined }),
    });
  }
  if (filters.browser) {
    activeChips.push({
      key: "browser",
      label: `Browser: ${filters.browser}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { browser: undefined }),
    });
  }
  if (filters.os) {
    activeChips.push({
      key: "os",
      label: `OS: ${filters.os}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { os: undefined }),
    });
  }
  if (filters.event) {
    activeChips.push({
      key: "event",
      label: `Event: ${filters.event}`,
      clearHref: buildOverviewHref(activeSite.id, days, section, filters, { event: undefined }),
    });
  }

  const skimRatePct =
    data.totals.articleViews > 0
      ? Math.round((data.totals.articleSkims / data.totals.articleViews) * 100)
      : null;

  const windowPhrase = days === 1 ? "Last 24 hours" : `Last ${days} days`;
  const activeBuckets = data.daily.filter((pt) => pt.views > 0);
  const avgBucketViews =
    activeBuckets.length > 0
      ? Math.round(activeBuckets.reduce((sum, pt) => sum + pt.views, 0) / activeBuckets.length)
      : 0;
  const chartBands: ChartHighlightBand[] = [];
  if (avgBucketViews > 0 && data.daily.length >= 5) {
    const topBucket = data.daily.reduce(
      (best, pt) => (pt.views > best.views ? pt : best),
      data.daily[0]!
    );
    if (topBucket.views >= Math.max(avgBucketViews * 1.35, avgBucketViews + 6)) {
      chartBands.push({
        startDay: topBucket.day,
        label: `Traffic spike (${topBucket.views.toLocaleString()} views)`,
        tone: "event",
      });
    }
  }
  const viewsDelta =
    data.previousTotals.views > 0
      ? (() => {
          const pct = Math.round(
            ((data.totals.views - data.previousTotals.views) / data.previousTotals.views) * 100
          );
          return {
            label: `${pct > 0 ? "+" : ""}${pct}% vs prev`,
            trend: (pct > 0 ? "up" : pct < 0 ? "down" : "flat") as "up" | "down" | "flat",
          };
        })()
      : null;

  return (
    <>
      <PageToolbar
        eyebrow={activeSite.domains[0] ?? activeSite.id}
        title="Overview"
        days={days}
        section={section}
        sections={activeSite.config.sections}
        showSection
        activeReaders={data.activeReaders}
        exportKind="overview"
      />

      {hasActiveOverviewFilters(filters) && (
        <div className="okur-filter-bar" role="region" aria-label="Active filters">
          <span className="okur-filter-bar-label">Filtered by</span>
          {activeChips.map((chip) => (
            <Link
              key={chip.key}
              href={chip.clearHref}
              className="okur-filter-chip"
              aria-label={`Remove filter ${chip.label}`}
            >
              <span>{chip.label}</span>
              <X size={12} aria-hidden="true" />
            </Link>
          ))}
          <Link
            href={buildOverviewHref(activeSite.id, days, section, {}, {})}
            className="okur-filter-clear"
          >
            Clear all
          </Link>
        </div>
      )}

      <section className="okur-kpi-strip okur-kpi-strip-5" aria-label="Key metrics">
        <div className="okur-kpi">
          <div className="okur-kpi-label">
            <span>Visitors</span>
            <DeltaBadge current={data.totals.visitors} previous={data.previousTotals.visitors} />
          </div>
          <div className="okur-kpi-value">{data.totals.visitors.toLocaleString()}</div>
          <div className="okur-kpi-sub">Counted once per day, no cookies</div>
        </div>

        <div className="okur-kpi">
          <div className="okur-kpi-label">
            <span>Views</span>
            <DeltaBadge current={data.totals.views} previous={data.previousTotals.views} />
          </div>
          <div className="okur-kpi-value">{data.totals.views.toLocaleString()}</div>
          <div className="okur-kpi-sub">{windowPhrase}</div>
        </div>

        <div className="okur-kpi">
          <div className="okur-kpi-label">
            <span>Sessions</span>
            <DeltaBadge current={data.totals.sessions} previous={data.previousTotals.sessions} />
          </div>
          <div className="okur-kpi-value">{data.totals.sessions.toLocaleString()}</div>
          <div className="okur-kpi-sub">New after 30 min idle</div>
        </div>

        <div className="okur-kpi okur-kpi-hero">
          <div className="okur-kpi-label">
            <span>Read rate</span>
            <DeltaBadge
              current={data.totals.readRatePct}
              previous={data.previousTotals.readRatePct}
              unit="pt"
            />
          </div>
          <div className="okur-kpi-value">
            {data.totals.readRatePct !== null ? `${data.totals.readRatePct}%` : "-"}
          </div>
          <div className="okur-kpi-sub">
            {data.totals.articleViews > 0
              ? `${data.totals.articleReads}/${data.totals.articleViews} article views · ${skimRatePct}% skimmed`
              : "No tracked article views"}
          </div>
        </div>

        <div className="okur-kpi">
          <div className="okur-kpi-label">
            <span>Median engaged</span>
            <DeltaBadge
              current={data.totals.medianEngagedMs}
              previous={data.previousTotals.medianEngagedMs}
            />
          </div>
          <div className="okur-kpi-value">{formatDuration(data.totals.medianEngagedMs)}</div>
          <div className="okur-kpi-sub">Median scroll {data.totals.medianScroll}%</div>
        </div>
      </section>

      <DailyTrafficChart
        data={data.daily}
        periodSummary={`${data.totals.views.toLocaleString()} views · ${data.totals.visitors.toLocaleString()} visitors`}
        periodDelta={viewsDelta}
        referenceLine={
          avgBucketViews > 0
            ? { value: avgBucketViews, label: `Avg ${avgBucketViews}/${days === 1 ? "h" : "d"}` }
            : undefined
        }
        bands={chartBands}
      />

      <div className="okur-grid okur-grid-split">
        <TabbedPanel
          ariaLabel="Pages views"
          tabs={[
            {
              value: "top",
              label: "Top pages",
              content: (
                <RankedList columns={["Page", "Visitors", "Views", "Engaged"]} rows={pageRows} />
              ),
            },
            {
              value: "entry",
              label: "Entry pages",
              content: (
                <RankedList
                  columns={["Entry page", "Visitors", "Entrances"]}
                  rows={entryExitRows(data.entryPages)}
                />
              ),
            },
            {
              value: "exit",
              label: "Exit pages",
              content: (
                <RankedList
                  columns={["Exit page", "Visitors", "Exits"]}
                  rows={entryExitRows(data.exitPages)}
                />
              ),
            },
          ]}
        />
        <TabbedPanel
          ariaLabel="Traffic sources"
          note="Click a row to filter"
          tabs={[
            {
              value: "sources",
              label: "Sources",
              content: <RankedList columns={["Source", "Visitors", "Views"]} rows={sourceRows} />,
            },
            {
              value: "campaigns",
              label: "Campaigns",
              content: (
                <RankedList
                  columns={["Campaign", "Visitors", "Views"]}
                  rows={campaignRows}
                  emptyText="No UTM-tagged visits in this window."
                />
              ),
            },
          ]}
        />
      </div>

      <div className="okur-grid okur-grid-3">
        <TabbedPanel
          note="Click a row to filter"
          tabs={[
            {
              value: "countries",
              label: "Countries",
              content: (
                <RankedList
                  columns={["Country", "Visitors", "Views"]}
                  rows={breakdownRows(
                    data.countries,
                    "country",
                    (c) => <CountryFlag code={c} />,
                    countryName
                  )}
                />
              ),
            },
          ]}
        />
        <TabbedPanel
          ariaLabel="Client environments"
          note="Click a row to filter"
          tabs={[
            {
              value: "devices",
              label: "Devices",
              content: (
                <RankedList
                  columns={["Device", "Visitors", "Views"]}
                  rows={breakdownRows(
                    data.devices,
                    "device",
                    (d) => <DeviceIcon device={d} />,
                    deviceLabel
                  )}
                />
              ),
            },
            {
              value: "browsers",
              label: "Browsers",
              content: (
                <RankedList
                  columns={["Browser", "Visitors", "Views"]}
                  rows={breakdownRows(data.browsers, "browser", (b) => (
                    <BrowserIcon browser={b} />
                  ))}
                />
              ),
            },
            {
              value: "os",
              label: "OS",
              content: (
                <RankedList
                  columns={["System", "Visitors", "Views"]}
                  rows={breakdownRows(data.operatingSystems, "os", (o) => <OsIcon os={o} />)}
                />
              ),
            },
          ]}
        />
        <TabbedPanel
          note="Click to inspect props"
          tabs={[
            {
              value: "events",
              label: "Custom events",
              content: (
                <CustomEventsPanel
                  events={data.events}
                  activeEvent={filters.event}
                  filterHrefs={Object.fromEntries(
                    data.events.map((ev) => [ev.name, toggleFilterHref("event", ev.name)])
                  )}
                />
              ),
            },
          ]}
        />
      </div>

      <ReadingRhythmHeatmap cells={data.rhythm} windowLabel={windowPhrase} />
    </>
  );
}
