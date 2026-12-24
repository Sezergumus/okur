// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { BarList } from "@/components/dashboard/BarList";
import { Face, Facts, OutcomeLegend, Split } from "@/components/dashboard/bits";
import { GroundChart } from "@/components/dashboard/GroundChart";
import { SourceIcon } from "@/components/dashboard/icons";
import { PageBar } from "@/components/dashboard/PageBar";
import { QuickLink } from "@/components/dashboard/QuickLink";
import { SectionShafts } from "@/components/dashboard/SectionShafts";
import { Sky } from "@/components/dashboard/Sky";
import { clampDays, getArticleDetail, listDashboardSites, type ArticleDetailData } from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import {
  firstParam,
  formatChange,
  formatClock,
  formatNumber,
  formatWindow,
  pct,
  WINDOW_LABELS,
} from "@/lib/format";
import { ENOUGH_VIEWS, pointsText } from "@/lib/overview-copy";
import { formatDuration, humanizeSectionId, minReadMsForWords } from "@/lib/reading";
import { sourceLabel } from "@/lib/sources";
import { visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

interface ArticlePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardArticlePage({ searchParams }: ArticlePageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const path = firstParam(params.path);
  const days = clampDays(firstParam(params.days));
  if (!path) notFound();

  const sites = await listDashboardSites();
  const site = sites.find((s) => s.id === requestedSite) ?? sites[0];
  if (!site) notFound();
  const detail = await getArticleDetail(site.id, path, days);
  if (!detail) notFound();

  const nowMs = Date.now();
  const { summary, previous } = detail;
  const outcomes = { reads: summary.readCount, skims: summary.skimCount, lefts: summary.leftEarlyCount };
  const opened = outcomes.reads + outcomes.skims + outcomes.lefts;
  const isArticle = opened > 0 || detail.sections.length > 0;

  return (
    <main id="main">
      <Sky page="article" />
      <PageBar
        when={formatWindow(days, nowMs)}
        days={days}
        back={{ href: `/dashboard/articles?site=${encodeURIComponent(site.id)}&days=${days}`, label: "Articles" }}
      />
      <section className="lede">
        <div>
          <h1 className="title">{detail.title ?? path}</h1>
          <p>{finding(detail)}</p>
        </div>
        <Facts
          items={[
            {
              label: "Visitors",
              value: formatNumber(summary.visitors),
              note: formatChange(summary.visitors, previous.visitors),
            },
            summary.words
              ? { label: "Length", value: formatNumber(summary.words), note: "words" }
              : {
                  label: "Views",
                  value: formatNumber(summary.views),
                  note: formatChange(summary.views, previous.views),
                },
            summary.words
              ? {
                  label: "Counts as read",
                  value: formatDuration(minReadMsForWords(summary.words, site.config.readingWpm)),
                  note: "and the end reached",
                }
              : { label: "Median depth", value: `${summary.medianScroll}%`, note: "scrolled" },
            {
              label: "Median time",
              value: formatDuration(summary.medianEngagedMs),
              note: formatChange(summary.medianEngagedMs, previous.medianEngagedMs),
            },
          ]}
        />
      </section>

      {opened > 0 && (
        <section className="outcome">
          <Split {...outcomes} max={opened} />
          <OutcomeLegend {...outcomes} />
          <p className="rest">
            {formatNumber(summary.views)} {summary.views === 1 ? "view" : "views"} of <code>{path}</code>. Half of them
            scrolled {summary.medianScroll}% or further, and a quarter stayed {formatDuration(summary.p75EngagedMs)} or
            longer.
          </p>
        </section>
      )}

      {isArticle && <SectionShafts sections={detail.sections} />}

      <div className="two">
        <section>
          <div className="head">
            <h2>{isArticle ? "Who sends its readers" : "Who sends visitors here"}</h2>
          </div>
          <BarList
            rows={detail.sources.map((s) => ({ ...s, key: s.name, name: sourceLabel(s.name), icon: <SourceIcon source={s.name} /> }))}
            sortable
            empty="No visits in this window."
          />
        </section>
        {isArticle && (
          <section>
            <div className="head">
              <h2>Read it lately</h2>
            </div>
            <ol className="slim">
              {detail.latestReaders.map((r) => (
                <li key={r.hash}>
                  <Face hash={r.hash} read />
                  <div>
                    <QuickLink
                      className="who"
                      href={`/dashboard/visitor?site=${encodeURIComponent(site.id)}&id=${r.hash}&days=${days}`}
                    >
                      {visitorName(r.hash)}
                    </QuickLink>
                    <p>
                      {sourceLabel(r.source)}, {formatClock(r.ts, nowMs)}
                    </p>
                  </div>
                  <b>{formatDuration(r.engagedMs)}</b>
                </li>
              ))}
              {detail.latestReaders.length === 0 && <li className="none">Nobody finished it in this window.</li>}
            </ol>
          </section>
        )}
      </div>

      <div className="head wide">
        <h2>Over time</h2>
      </div>
      <GroundChart
        title="This page over time"
        points={detail.daily}
        hourly={days === 1}
        visitors={summary.visitors}
        views={summary.views}
        launches={[]}
      />
    </main>
  );
}

function finding({ summary, previous, sections, days }: ArticleDetailData): React.ReactNode {
  const opened = summary.readCount + summary.skimCount + summary.leftEarlyCount;
  if (summary.views === 0) return `Nobody opened this page in the last ${WINDOW_LABELS[days]}.`;
  if (opened === 0) {
    return summary.words
      ? "Somebody has it open now. Time and depth arrive when they leave the page."
      : "This page has no article markup, so Okur counts its visits and cannot tell who read it.";
  }
  const rate = pct(summary.readCount, opened);
  const before = pct(previous.reads, previous.articleViews);
  const longest = sections.reduce<(typeof sections)[number] | null>(
    (top, s) => (s.medianDwellMs > (top?.medianDwellMs ?? 0) ? s : top),
    null
  );
  const comparable = opened >= ENOUGH_VIEWS && previous.articleViews >= ENOUGH_VIEWS && rate !== before;
  return (
    <>
      <b>{rate}%</b> read it to the end
      {comparable &&
        `, ${pointsText(rate - before)} ${rate > before ? "more" : "less"} than in the ${WINDOW_LABELS[days]} before`}
      .
      {longest && (
        <>
          {" "}
          They stayed longest at <b>“{longest.title || humanizeSectionId(longest.sectionId)}”</b>.
        </>
      )}
    </>
  );
}
