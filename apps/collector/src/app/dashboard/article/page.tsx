// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DailyTrafficChart } from "@/components/dashboard/DailyTrafficChart";
import { SourceIcon } from "@/components/dashboard/icons";
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import { RankedList } from "@/components/dashboard/RankedList";
import { ReadSkimBar } from "@/components/dashboard/ReadSkimBar";
import { SectionMarginView } from "@/components/dashboard/SectionMarginView";
import { TabbedPanel } from "@/components/dashboard/TabbedPanel";
import { clampDays, getArticleDetail, listDashboardSites } from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { firstParam } from "@/lib/format";
import { formatDuration, READ_FRACTION } from "@/lib/reading";

export const dynamic = "force-dynamic";

interface ArticleDetailPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardArticleDetailPage({
  searchParams,
}: ArticleDetailPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const path = firstParam(params.path);
  const days = clampDays(firstParam(params.days));

  if (!path || !path.startsWith("/")) {
    notFound();
  }

  const sites = await listDashboardSites();
  if (sites.length === 0) {
    notFound();
  }
  const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0]!;
  const detail = await getArticleDetail(activeSite.id, path, days);
  if (!detail) {
    notFound();
  }

  const { summary } = detail;
  const readingWpm = activeSite.config.readingWpm;
  const reachedEndPct =
    summary.views > 0 ? Math.round((summary.reachedEndCount / summary.views) * 100) : 0;
  const estMinutes =
    summary.words && summary.words > 0 ? (summary.words / readingWpm).toFixed(1) : null;
  const readThresholdSec =
    summary.words && summary.words > 0
      ? Math.round(((READ_FRACTION * summary.words) / readingWpm) * 60)
      : null;
  const windowLabel = days === 1 ? "Last 24 hours" : `Last ${days} days`;
  const activeDays = detail.daily.filter((pt) => pt.views > 0);
  const avgDailyViews =
    activeDays.length > 0
      ? Math.round(activeDays.reduce((sum, pt) => sum + pt.views, 0) / activeDays.length)
      : 0;

  return (
    <>
      <PageToolbar
        eyebrow={
          <Link
            href={`/dashboard/articles?site=${encodeURIComponent(activeSite.id)}&days=${days}`}
            className="okur-back"
          >
            <ArrowLeft size={12} aria-hidden="true" /> Articles
          </Link>
        }
        title={
          detail.title ? (
            <span className="okur-article-detail-heading">
              <span>{detail.title}</span>
              <span className="okur-article-detail-path">{detail.path}</span>
            </span>
          ) : (
            <span className="okur-mono okur-path-title">{detail.path}</span>
          )
        }
        days={days}
      />

      <dl className="okur-spec-ledger" aria-label="Article specification">
        <div className="okur-spec-item">
          <dt>Words</dt>
          <dd>{summary.words && summary.words > 0 ? summary.words.toLocaleString() : "Not recorded"}</dd>
        </div>
        <div className="okur-spec-item">
          <dt>Est. read</dt>
          <dd>{estMinutes ? `${estMinutes} min @ ${readingWpm} wpm` : "Pending"}</dd>
        </div>
        <div className="okur-spec-item">
          <dt>Read threshold</dt>
          <dd>{readThresholdSec !== null ? `${formatDuration(readThresholdSec * 1000)} + end` : "End sentinel"}</dd>
        </div>
        <div className="okur-spec-item">
          <dt>Sections tracked</dt>
          <dd>{detail.sections.length > 0 ? `${detail.sections.length} headings` : "None yet"}</dd>
        </div>
        <div className="okur-spec-item">
          <dt>Window</dt>
          <dd>
            {windowLabel} · {summary.views.toLocaleString()} views
          </dd>
        </div>
      </dl>

      <section className="okur-kpi-strip" aria-label="Article metrics">
        <div className="okur-kpi">
          <div className="okur-kpi-label">Visitors</div>
          <div className="okur-kpi-value">{summary.visitors.toLocaleString()}</div>
          <div className="okur-kpi-sub">{summary.views.toLocaleString()} views</div>
        </div>
        <div
          className={
            readThresholdSec !== null && summary.medianEngagedMs >= readThresholdSec * 1000
              ? "okur-kpi okur-kpi-hero"
              : "okur-kpi"
          }
        >
          <div className="okur-kpi-label">Median engaged</div>
          <div className="okur-kpi-value">{formatDuration(summary.medianEngagedMs)}</div>
          <div className="okur-kpi-sub">
            P75 {formatDuration(summary.p75EngagedMs)}
            {readThresholdSec !== null && ` · read from ${formatDuration(readThresholdSec * 1000)}`}
          </div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Median scroll</div>
          <div className="okur-kpi-value">{summary.medianScroll}%</div>
          <div className="okur-kpi-sub">Deepest point per view</div>
        </div>
        <div className="okur-kpi">
          <div className="okur-kpi-label">Reached end</div>
          <div className="okur-kpi-value">{reachedEndPct}%</div>
          <div className="okur-kpi-sub">
            {summary.reachedEndCount} of {summary.views} views
          </div>
        </div>
      </section>

      <section className="okur-block">
        <div className="okur-block-head">
          <h2 className="okur-block-title">Reading outcomes</h2>
          <span className="okur-block-note">Read vs skim vs left early</span>
        </div>
        <ReadSkimBar
          readCount={summary.readCount}
          skimCount={summary.skimCount}
          leftEarlyCount={summary.leftEarlyCount}
          words={summary.words}
          readingWpm={readingWpm}
        />
      </section>

      <section className="okur-block">
        <div className="okur-block-head">
          <h2 className="okur-block-title">Where readers slow down</h2>
          <span className="okur-block-note">
            Median dwell per section. Tunnel width shows reader reach; select a heading to inspect.
          </span>
        </div>
        <SectionMarginView sections={detail.sections} />
      </section>

      <div className="okur-grid okur-grid-split">
        <DailyTrafficChart
          data={detail.daily}
          compact
          referenceLine={
            avgDailyViews > 0
              ? { value: avgDailyViews, label: `Avg ${avgDailyViews}/${days === 1 ? "h" : "d"}` }
              : undefined
          }
        />
        <TabbedPanel
          tabs={[
            {
              value: "sources",
              label: "Sources",
              content: (
                <RankedList
                  columns={["Source", "Visitors", "Views"]}
                  rows={detail.sources.map((s) => ({
                    key: s.name,
                    icon: <SourceIcon source={s.name} />,
                    label: s.name,
                    values: [s.visitors.toLocaleString(), s.views.toLocaleString()],
                    bar: s.visitors,
                  }))}
                />
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
