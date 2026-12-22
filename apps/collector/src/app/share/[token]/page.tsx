// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DailyTrafficChart } from "@/components/dashboard/DailyTrafficChart";
import { CountryFlag, SourceIcon } from "@/components/dashboard/icons";
import { MascotStamp } from "@/components/dashboard/MascotStamp";
import { RankedList, type RankedRow } from "@/components/dashboard/RankedList";
import { TabbedPanel } from "@/components/dashboard/TabbedPanel";
import { ThemeToggle } from "@/components/dashboard/ThemeToggle";
import { clampDays, getOverviewData, type DayWindow } from "@/db/dashboard";
import { findSiteByShareToken } from "@/db/sites";
import { countryName, firstParam } from "@/lib/format";
import { formatDuration } from "@/lib/reading";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared Reading Ledger · Okur Analytics",
  robots: { index: false, follow: false },
};

const WINDOW_OPTIONS: Array<{ value: DayWindow; label: string }> = [
  { value: 1, label: "24h" },
  { value: 7, label: "7d" },
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
];

interface SharePageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PublicSharePage({ params, searchParams }: SharePageProps) {
  const { token } = await params;
  const sp = await searchParams;
  const days = clampDays(firstParam(sp.days));

  let site;
  try {
    site = await findSiteByShareToken(token);
  } catch {
    notFound();
  }
  if (!site) {
    notFound();
  }

  const data = await getOverviewData(site.id, days, "all", {});
  if (!data) {
    notFound();
  }

  const pageRows: RankedRow[] = data.topPages.map((p) => {
    const outcomes = p.readCount + p.skimCount + p.leftEarlyCount;
    const isArticle = p.words !== null && p.words > 0 && outcomes > 0;
    const readBadge = isArticle ? (
      <span className="okur-mark">{Math.round((p.readCount / outcomes) * 100)}% read</span>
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
      values: [
        p.visitors.toLocaleString(),
        p.views.toLocaleString(),
        formatDuration(p.medianEngagedMs),
      ],
      bar: p.visitors,
    };
  });

  const sourceRows: RankedRow[] = data.sources.map((s) => ({
    key: s.name,
    icon: <SourceIcon source={s.name} />,
    label: s.name,
    values: [s.visitors.toLocaleString(), s.views.toLocaleString()],
    bar: s.visitors,
  }));

  const countryRows: RankedRow[] = data.countries.map((c) => ({
    key: c.label,
    icon: <CountryFlag code={c.label} />,
    label: countryName(c.label),
    values: [c.visitors.toLocaleString(), c.views.toLocaleString()],
    bar: c.visitors,
  }));

  const skimRatePct =
    data.totals.articleViews > 0
      ? Math.round((data.totals.articleSkims / data.totals.articleViews) * 100)
      : null;

  return (
    <main className="okur-share-shell">
      <header className="okur-share-header">
        <div className="okur-share-brand">
          <MascotStamp size={30} />
          <div>
            <div className="okur-eyebrow">
              Shared reading ledger · {site.domains[0] ?? site.id}
            </div>
            <h1 className="okur-page-heading" style={{ marginTop: 2 }}>
              {site.name}
            </h1>
          </div>
        </div>

        <div className="okur-share-controls">
          <div className="okur-segmented" role="navigation" aria-label="Time window">
            {WINDOW_OPTIONS.map((opt) => (
              <Link
                key={opt.value}
                href={`/share/${encodeURIComponent(token)}?days=${opt.value}`}
                aria-current={days === opt.value ? "page" : undefined}
                data-active={days === opt.value ? "true" : undefined}
                className="okur-seg-link"
              >
                {opt.label}
              </Link>
            ))}
          </div>
          <ThemeToggle />
        </div>
      </header>

      <section className="okur-kpi-strip okur-kpi-strip-5" aria-label="Key metrics">
        <div className="okur-kpi">
          <div className="okur-kpi-label">Daily visitors</div>
          <div className="okur-kpi-value">{data.totals.visitors.toLocaleString()}</div>
          <div className="okur-kpi-sub">No cookies · daily rotating hash</div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Views</div>
          <div className="okur-kpi-value">{data.totals.views.toLocaleString()}</div>
          <div className="okur-kpi-sub">{days === 1 ? "Last 24 hours" : `Last ${days} days`}</div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Sessions</div>
          <div className="okur-kpi-value">{data.totals.sessions.toLocaleString()}</div>
          <div className="okur-kpi-sub">30 min idle window</div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Read rate</div>
          <div className="okur-kpi-value">
            {data.totals.readRatePct !== null ? `${data.totals.readRatePct}%` : "–"}
          </div>
          <div className="okur-kpi-sub">
            {data.totals.articleViews > 0
              ? `${data.totals.articleReads}/${data.totals.articleViews} articles · ${skimRatePct}% skimmed`
              : "No tracked articles"}
          </div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Median engaged</div>
          <div className="okur-kpi-value">{formatDuration(data.totals.medianEngagedMs)}</div>
          <div className="okur-kpi-sub">Median scroll {data.totals.medianScroll}%</div>
        </div>
      </section>

      <DailyTrafficChart data={data.daily} />

      <div className="okur-grid okur-grid-split">
        <TabbedPanel
          tabs={[
            {
              value: "top",
              label: "Top pages & articles",
              content: (
                <RankedList columns={["Page", "Visitors", "Views", "Engaged"]} rows={pageRows} />
              ),
            },
          ]}
        />
        <TabbedPanel
          tabs={[
            {
              value: "sources",
              label: "Sources",
              content: <RankedList columns={["Source", "Visitors", "Views"]} rows={sourceRows} />,
            },
            {
              value: "countries",
              label: "Countries",
              content: <RankedList columns={["Country", "Visitors", "Views"]} rows={countryRows} />,
            },
          ]}
        />
      </div>

      <footer className="okur-share-footer">
        Powered by <strong>Okur Analytics</strong> · Privacy-friendly reading analytics · Read-only
        public view
      </footer>
    </main>
  );
}
