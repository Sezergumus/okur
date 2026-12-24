// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { ArticlesTable, type ArticleTableRow } from "@/components/dashboard/ArticlesTable";
import { Facts } from "@/components/dashboard/bits";
import { EmptySitePage } from "@/components/dashboard/EmptySitePage";
import { PageBar } from "@/components/dashboard/PageBar";
import { QuickLink } from "@/components/dashboard/QuickLink";
import { Shafts } from "@/components/dashboard/Shafts";
import { Sky } from "@/components/dashboard/Sky";
import {
  clampDays,
  getArticlesList,
  listDashboardSites,
  normalizeSectionFilter,
  siteHasVisits,
  type ArticlesListData,
  type DayWindow,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import {
  countOf,
  firstParam,
  formatChange,
  formatDay,
  formatNumber,
  formatWindow,
  pct,
  WINDOW_LABELS,
} from "@/lib/format";
import { ENOUGH_VIEWS } from "@/lib/overview-copy";
import { formatDuration } from "@/lib/reading";

export const dynamic = "force-dynamic";

interface ArticlesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const SHAFTS = 8;

export default async function DashboardArticlesPage({ searchParams }: ArticlesPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const days = clampDays(firstParam(params.days));

  const sites = await listDashboardSites();
  const site = sites.find((s) => s.id === requestedSite) ?? sites[0];
  if (!site) notFound();
  const section = normalizeSectionFilter(firstParam(params.section), site.config.sections);
  const data = await getArticlesList(site.id, days, section);
  if (!data) notFound();
  if (data.articles.length + data.otherPages.length === 0 && !(await siteHasVisits(site.id))) {
    return <EmptySitePage site={site} />;
  }

  const nowMs = Date.now();
  const { totals, previousTotals: before } = data;
  const articleHref = (path: string) =>
    `/dashboard/article?site=${encodeURIComponent(site.id)}&path=${encodeURIComponent(path)}&days=${days}`;

  const rows: ArticleTableRow[] = data.articles.map((a) => {
    const since = a.firstSeen ? Date.parse(a.firstSeen) : 0;
    const isNew = since > nowMs - days * 86_400_000;
    return {
      path: a.path,
      title: a.title ?? a.path,
      href: articleHref(a.path),
      views: a.views,
      visitors: a.visitors,
      medianEngagedMs: a.medianEngagedMs,
      words: a.words ?? 0,
      reads: a.readCount,
      skims: a.skimCount,
      lefts: a.leftEarlyCount,
      since,
      sinceLabel: a.firstSeen ? formatDay(a.firstSeen) : "·",
      // A handful of earlier views would turn every change into a wild percentage
      change: isNew ? "new" : a.previousViews < 5 ? "" : formatChange(a.views, a.previousViews),
    };
  });

  const measured = rows
    .filter((r) => r.words > 0 && r.reads + r.skims + r.lefts > 0)
    .slice(0, SHAFTS)
    .sort((a, b) => a.words - b.words);
  const opened = (r: ArticleTableRow) => r.reads + r.skims + r.lefts;
  const rate = (r: ArticleTableRow) => pct(r.reads, opened(r));
  const deepest = Math.max(1, ...measured.map(rate));
  const widest = Math.max(1, ...measured.map(opened));

  return (
    <main id="main">
      <Sky page="articles" />
      <PageBar
        when={formatWindow(days, nowMs)}
        days={days}
        section={section}
        sections={site.config.sections}
        exportKind="articles"
      />
      <section className="lede">
        <div>
          <h1 className="title">{headline(data, days)}</h1>
          <p>{finding(rows)}</p>
        </div>
        <Facts
          items={[
            { label: "Articles", value: formatNumber(rows.length), note: "with visits" },
            {
              label: "Views",
              value: formatNumber(totals.articleViews),
              note: formatChange(totals.articleViews, before.articleViews),
            },
            {
              label: "Read to the end",
              value: formatNumber(totals.reads),
              note: formatChange(totals.reads, before.reads),
            },
            {
              label: "Median time",
              value: formatDuration(totals.medianEngagedMs),
              note: formatChange(totals.medianEngagedMs, before.medianEngagedMs),
            },
          ]}
        />
      </section>

      <ArticlesTable rows={rows} compare={WINDOW_LABELS[days]!} />

      {measured.length > 1 && (
        <>
          <div className="head wide">
            <h2>From the shortest to the longest</h2>
            <p className="cap wide-only">
              {rows.length > SHAFTS ? `The ${SHAFTS} most viewed. ` : ""}Deeper means more of its readers reached
              the end. Wider means more views.
            </p>
            <p className="cap narrow-only">A longer bar means more of its readers reached the end.</p>
          </div>
          <Shafts
            deep={210}
            foot={78}
            items={measured.map((r) => ({
              title: r.title,
              below: `${formatNumber(r.words)} words`,
              href: r.href,
              kind: "r",
              width: Math.sqrt(opened(r) / widest),
              depth: rate(r) / deepest,
              figure: `${rate(r)}%`,
            }))}
          />
        </>
      )}

      {data.otherPages.length > 0 && (
        <section className="others">
          <div className="head">
            <h2>Other pages</h2>
            <p className="cap">No article markup here, so only visits are counted.</p>
          </div>
          <ol className="plain">
            {data.otherPages.map((p) => (
              <li key={p.path}>
                <div>
                  <QuickLink href={articleHref(p.path)}>
                    <b>{p.title ?? p.path}</b>
                  </QuickLink>
                  {p.title && <small>{p.path}</small>}
                </div>
                <span>{countOf(p.views, "view")}</span>
                <span>{countOf(p.visitors, "visitor")}</span>
                <span>{formatDuration(p.medianEngagedMs)} median</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

const FEW = ["", "One article brings", "Two articles bring", "Three articles bring", "Four articles bring", "Five articles bring"];

/** How few articles carry half of all the reading. */
function headline({ articles, totals }: ArticlesListData, days: DayWindow): string {
  const span = `in the last ${WINDOW_LABELS[days]}`;
  if (articles.length === 0) return `No article was opened ${span}.`;
  if (articles.length === 1 || totals.reads === 0) {
    return `${countOf(articles.length, "article")} had visitors ${span}.`;
  }
  const reads = articles.map((a) => a.readCount).sort((a, b) => b - a);
  let count = 0;
  for (let sum = 0; count < reads.length && sum * 2 < totals.reads; count += 1) sum += reads[count]!;
  return `${FEW[count] ?? `${count} articles bring`} in half of everything read ${span}.`;
}

function finding(rows: ArticleTableRow[]): React.ReactNode {
  const rate = (r: ArticleTableRow) => pct(r.reads, r.reads + r.skims + r.lefts);
  const solid = rows.filter((r) => r.reads + r.skims + r.lefts >= ENOUGH_VIEWS).sort((a, b) => rate(b) - rate(a));
  const best = solid[0];
  const worst = solid[solid.length - 1];
  if (!best || !worst || rate(best) === rate(worst)) {
    return "There are too few visits here to say which one holds people best.";
  }
  return (
    <>
      Readers finish <b>“{best.title}”</b> most often, <b>{rate(best)}%</b> of the time. They give up most on{" "}
      <b>“{worst.title}”</b>, where <b>{rate(worst)}%</b> get to the end.
    </>
  );
}
