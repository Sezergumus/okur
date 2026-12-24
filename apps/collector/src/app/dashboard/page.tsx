// SPDX-License-Identifier: AGPL-3.0-only
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarList, HeadTabs, type BarRow } from "@/components/dashboard/BarList";
import { Face, Facts } from "@/components/dashboard/bits";
import { EmptySitePage } from "@/components/dashboard/EmptySitePage";
import { EventList } from "@/components/dashboard/EventList";
import { GroundChart } from "@/components/dashboard/GroundChart";
import {
  BrowserIcon,
  CountryFlag,
  DeviceIcon,
  deviceLabel,
  OsIcon,
  SourceIcon,
} from "@/components/dashboard/icons";
import { Notice } from "@/components/dashboard/Notice";
import { PageBar, type FilterChip } from "@/components/dashboard/PageBar";
import { QuickLink } from "@/components/dashboard/QuickLink";
import { Readers } from "@/components/dashboard/Readers";
import { Rhythm } from "@/components/dashboard/Rhythm";
import { Sky } from "@/components/dashboard/Sky";
import { CodeBlock } from "@/components/dashboard/Snippet";
import {
  clampDays,
  getOverviewData,
  listDashboardSites,
  normalizeOverviewFilters,
  normalizeSectionFilter,
  siteHasVisits,
  type BreakdownRow,
  type DayWindow,
  type EntryExitRow,
  type OverviewFilters,
  type PathSectionFilter,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import {
  countryName,
  firstParam,
  formatChange,
  formatClock,
  formatNumber,
  formatWindow,
} from "@/lib/format";
import { overviewFinding, overviewHeadline, pageRow } from "@/lib/overview-copy";
import { formatDuration } from "@/lib/reading";
import { sourceLabel } from "@/lib/sources";
import { visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

interface OverviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const FILTER_PARAMS: Array<[keyof OverviewFilters, string]> = [
  ["source", "source"],
  ["utmSource", "utm_source"],
  ["utmMedium", "utm_medium"],
  ["utmCampaign", "utm_campaign"],
  ["country", "country"],
  ["device", "device"],
  ["browser", "browser"],
  ["os", "os"],
  ["event", "event"],
];

const DID = { read: "Read", skim: "Skimmed", left_early: "Left" } as const;

export default async function DashboardOverviewPage({ searchParams }: OverviewPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const days = clampDays(firstParam(params.days));
  const filters = normalizeOverviewFilters(
    Object.fromEntries(FILTER_PARAMS.map(([, name]) => [name, firstParam(params[name])]))
  );

  let sites;
  try {
    sites = await listDashboardSites();
  } catch (err) {
    return (
      <Notice
        page="no-database"
        title="Waiting for the database."
        below={
          <CodeBlock
            plain
            goes="Terminal, in the project folder"
            text={
              "docker compose up -d\ncp .env.example apps/collector/.env.local\npnpm db:migrate\npnpm db:seed-demo"
            }
          />
        }
      >
        <p>
          Okur could not connect to PostgreSQL. Start it, then reload this page. The database said:{" "}
          <code>{err instanceof Error ? err.message : "connection failed"}</code>
        </p>
      </Notice>
    );
  }

  if (sites.length === 0) {
    return (
      <Notice
        page="no-sites"
        title="No sites yet."
        actions={
          <Link className="btn" href="/dashboard/sites?new=1">
            Add your first site
          </Link>
        }
      >
        <p>
          Add one here, sync <code>okur.yml</code> with <code>pnpm site:sync</code>, or run{" "}
          <code>pnpm db:seed-demo</code> to look around with sample data.
        </p>
      </Notice>
    );
  }

  const requestedSite = firstParam(params.site);
  const site = sites.find((s) => s.id === requestedSite) ?? sites[0]!;
  const section = normalizeSectionFilter(firstParam(params.section), site.config.sections);
  const data = await getOverviewData(site.id, days, section, filters);
  if (!data) notFound();

  if (data.totals.views === 0 && !(await siteHasVisits(site.id))) {
    return <EmptySitePage site={site} />;
  }

  const nowMs = Date.now();
  const { totals, previousTotals } = data;
  const link = (patch: Partial<OverviewFilters>) => overviewHref(site.id, days, section, { ...filters, ...patch });
  const articleHref = (path: string) =>
    `/dashboard/article?site=${encodeURIComponent(site.id)}&path=${encodeURIComponent(path)}&days=${days}`;

  const breakdown = (
    rows: BreakdownRow[],
    key: "country" | "device" | "browser" | "os",
    icon: (raw: string) => React.ReactNode,
    name: (raw: string) => string = (raw) => raw
  ): BarRow[] =>
    rows.map((r) => ({
      ...r,
      key: r.label,
      name: name(r.label),
      icon: icon(r.label),
      active: filters[key] === r.label,
      href: link({ [key]: filters[key] === r.label ? undefined : r.label }),
    }));

  const sources: BarRow[] = data.sources.map((s) => ({
    ...s,
    key: s.name,
    name: sourceLabel(s.name),
    icon: <SourceIcon source={s.name} />,
    active: filters.source === s.name,
    href: link({ source: filters.source === s.name ? undefined : s.name }),
  }));

  const campaigns: BarRow[] = data.campaigns.map((c, i) => {
    const name = c.campaign ?? "(no campaign)";
    const active =
      filters.utmCampaign === name &&
      filters.utmSource === (c.source ?? undefined) &&
      filters.utmMedium === (c.medium ?? undefined);
    return {
      ...c,
      key: `${c.source}|${c.medium}|${c.campaign}|${i}`,
      name: c.campaign ?? "No campaign name",
      sub: [c.source, c.medium].filter(Boolean).join(", ") || undefined,
      active,
      href: link(
        active
          ? { utmCampaign: undefined, utmSource: undefined, utmMedium: undefined }
          : { utmCampaign: name, utmSource: c.source ?? undefined, utmMedium: c.medium ?? undefined }
      ),
    };
  });

  const pages = data.topPages.map((p) => ({ ...pageRow(p), href: articleHref(p.path) }));
  const articles = pages.filter((p) => p.articleViews > 0);
  const others = pages.filter((p) => p.articleViews === 0);
  const door = (rows: EntryExitRow[]) =>
    rows.slice(0, 8).map<BarRow>((r) => ({
      key: r.path,
      name: r.title ?? r.path,
      href: articleHref(r.path),
      views: r.count,
      visitors: r.visitors,
      articleViews: 0,
      reads: 0,
      skims: 0,
      lefts: 0,
    }));

  const visits = totals.sessions;
  const chips = filterChips(filters, link);
  const empty = "No visits in this window.";

  return (
    <main id="main">
      <Sky page="overview" />
      <PageBar
        when={formatWindow(days, nowMs)}
        days={days}
        section={section}
        sections={site.config.sections}
        exportKind="overview"
        chips={chips}
      />
      <section className="lede">
        <div>
          <h1>{overviewHeadline(totals, previousTotals, days)}</h1>
          <p>{overviewFinding(data)}</p>
        </div>
        <Facts
          items={[
            {
              label: "Visitors",
              value: formatNumber(totals.visitors),
              note: formatChange(totals.visitors, previousTotals.visitors),
              title: "Counted once per UTC day, without cookies",
            },
            {
              label: "Views",
              value: formatNumber(totals.views),
              note: formatChange(totals.views, previousTotals.views),
            },
            {
              label: "Visits",
              value: formatNumber(visits),
              note: visits > 0 ? `${(totals.views / visits).toFixed(1)} pages each` : "",
              title: "A new visit starts after 30 minutes away",
            },
            {
              label: "Median time",
              value: formatDuration(totals.medianEngagedMs),
              note: `${totals.medianScroll}% scrolled`,
              title: `Half of the views were in sight this long or longer. ${formatChange(totals.medianEngagedMs, previousTotals.medianEngagedMs)}`,
            },
          ]}
        />
      </section>

      <GroundChart
        title="Reading over time"
        points={data.daily}
        hourly={days === 1}
        visitors={totals.visitors}
        views={totals.views}
        launches={data.launches}
      />

      <div className="two">
        <HeadTabs
          label="Pages"
          tabs={[
            {
              key: "read",
              label: articles.length > 0 || pages.length === 0 ? "What was read" : "What was opened",
              content: (
                <>
                  <BarList
                    rows={articles.length > 0 ? articles : pages}
                    look="outcome"
                    sortable
                    limit={8}
                    empty="No article views in this window."
                  />
                  {articles.length > 0 && others.length > 0 && (
                    <p className="rest">
                      Other pages:{" "}
                      {others.slice(0, 5).map((p, i) => (
                        <span key={p.key}>
                          {i > 0 && ", "}
                          <QuickLink href={p.href}>{p.name}</QuickLink> <b>{formatNumber(p.views)}</b>
                        </span>
                      ))}
                    </p>
                  )}
                </>
              ),
            },
            { key: "in", label: "Came in on", content: <BarList rows={door(data.entryPages)} empty={empty} /> },
            { key: "out", label: "Left from", content: <BarList rows={door(data.exitPages)} empty={empty} /> },
          ]}
        />
        <HeadTabs
          label="Sources"
          start={filters.utmCampaign ? "campaigns" : undefined}
          tabs={[
            {
              key: "sources",
              label: "Who sends readers",
              content: <BarList rows={sources} sortable empty={empty} />,
            },
            ...(campaigns.length > 0
              ? [{ key: "campaigns", label: "Campaigns", content: <BarList rows={campaigns} empty={empty} /> }]
              : []),
          ]}
        />
      </div>

      {data.latestReaders.length > 0 && (
        <section className="people">
          <div className="head">
            <h2>Latest readers</h2>
            <div className="live">
              {data.hereNow.map((hash) => (
                <QuickLink
                  key={hash}
                  href={visitorHref(site.id, hash, days)}
                  data-tip={visitorName(hash)}
                  aria-label={`${visitorName(hash)}, here now`}
                >
                  <Face hash={hash} />
                </QuickLink>
              ))}
              <span>{data.activeReaders > 0 ? `${formatNumber(data.activeReaders)} here now` : "Nobody here right now"}</span>
            </div>
          </div>
          <Readers
            readers={data.latestReaders.map((r) => ({
              hash: r.hash,
              name: visitorName(r.hash),
              href: visitorHref(site.id, r.hash, days),
              outcome: r.outcome,
              did: DID[r.outcome],
              title: r.title ?? r.path,
              stayed: formatDuration(r.engagedMs),
              engagedMs: r.engagedMs,
              from: `${sourceLabel(r.source)}, ${formatClock(r.ts, nowMs)}`,
            }))}
          />
        </section>
      )}

      <div className="two flip">
        <Rhythm cells={data.rhythm} />
        <HeadTabs
          label="Breakdown"
          start={
            filters.event ? "events" : filters.os ? "os" : filters.browser ? "browser" : filters.device ? "device" : undefined
          }
          tabs={[
            {
              key: "country",
              label: "Countries",
              content: (
                <BarList
                  rows={breakdown(data.countries, "country", (c) => <CountryFlag code={c} />, countryName)}
                  limit={8}
                  empty={empty}
                />
              ),
            },
            {
              key: "device",
              label: "Devices",
              content: (
                <BarList
                  rows={breakdown(data.devices, "device", (d) => <DeviceIcon device={d} />, deviceLabel)}
                  empty={empty}
                />
              ),
            },
            {
              key: "browser",
              label: "Browsers",
              content: (
                <BarList rows={breakdown(data.browsers, "browser", (b) => <BrowserIcon browser={b} />)} empty={empty} />
              ),
            },
            {
              key: "os",
              label: "Systems",
              content: (
                <BarList rows={breakdown(data.operatingSystems, "os", (o) => <OsIcon os={o} />)} empty={empty} />
              ),
            },
            {
              key: "events",
              label: "Events",
              content: (
                <EventList
                  events={data.events}
                  activeEvent={filters.event}
                  hrefs={Object.fromEntries(
                    data.events.map((e) => [
                      e.name,
                      link({ event: filters.event === e.name ? undefined : e.name }),
                    ])
                  )}
                />
              ),
            },
          ]}
        />
      </div>
    </main>
  );
}

function visitorHref(siteId: string, hash: string, days: DayWindow): string {
  return `/dashboard/visitor?site=${encodeURIComponent(siteId)}&id=${hash}&days=${days}`;
}

function overviewHref(
  siteId: string,
  days: DayWindow,
  section: PathSectionFilter,
  filters: OverviewFilters
): string {
  const q = new URLSearchParams({ site: siteId, days: String(days) });
  if (section !== "all") q.set("section", section);
  for (const [key, name] of FILTER_PARAMS) {
    const value = filters[key];
    if (value) q.set(name, value);
  }
  return `/dashboard?${q.toString()}`;
}

function filterChips(
  filters: OverviewFilters,
  link: (patch: Partial<OverviewFilters>) => string
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.source) chips.push({ label: sourceLabel(filters.source), clearHref: link({ source: undefined }) });
  if (filters.utmCampaign || filters.utmSource || filters.utmMedium) {
    chips.push({
      label: `Campaign ${[filters.utmCampaign, filters.utmSource, filters.utmMedium].filter(Boolean).join(", ")}`,
      clearHref: link({ utmCampaign: undefined, utmSource: undefined, utmMedium: undefined }),
    });
  }
  if (filters.country) chips.push({ label: countryName(filters.country), clearHref: link({ country: undefined }) });
  if (filters.device) chips.push({ label: deviceLabel(filters.device), clearHref: link({ device: undefined }) });
  if (filters.browser) chips.push({ label: filters.browser, clearHref: link({ browser: undefined }) });
  if (filters.os) chips.push({ label: filters.os, clearHref: link({ os: undefined }) });
  if (filters.event) chips.push({ label: `Event ${filters.event}`, clearHref: link({ event: undefined }) });
  return chips;
}
