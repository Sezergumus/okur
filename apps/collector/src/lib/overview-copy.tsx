// SPDX-License-Identifier: AGPL-3.0-only
// The sentences at the top of the overview and the shared page.
import type { BarRow } from "@/components/dashboard/BarList";
import type { OverviewData, PageRow, PeriodTotals } from "@/db/dashboard";
import { pct, WINDOW_LABELS } from "@/lib/format";
import { DIRECT_SOURCE } from "@/lib/sources";

/** Below this many views a percentage says more about chance than about readers. */
export const ENOUGH_VIEWS = 20;

export function pointsText(diff: number): string {
  return `${Math.abs(diff)} ${Math.abs(diff) === 1 ? "point" : "points"}`;
}

export function overviewHeadline(
  totals: Pick<PeriodTotals, "articleViews" | "readRatePct">,
  previous: { articleViews: number; readRatePct: number | null },
  days: number
): React.ReactNode {
  const span = `in the last ${WINDOW_LABELS[days]}`;
  if (totals.articleViews === 0 || totals.readRatePct === null) return `No article views ${span}.`;
  const diff = totals.readRatePct - (previous.readRatePct ?? 0);
  if (
    totals.articleViews < ENOUGH_VIEWS ||
    previous.articleViews < ENOUGH_VIEWS ||
    previous.readRatePct === null
  ) {
    return (
      <>
        <em>{totals.readRatePct}%</em> read to the end {span}.
      </>
    );
  }
  return diff === 0 ? (
    <>
      <em>Reading</em> held steady {span}.
    </>
  ) : (
    <>
      <em>Reading</em> is {diff > 0 ? "up" : "down"} {pointsText(diff)} {span}.
    </>
  );
}

export function overviewFinding(
  data: Pick<OverviewData, "sources" | "topPages" | "filters" | "totals">
): React.ReactNode {
  // Sources can be lowercase campaign tags, and these names open a sentence
  const named = (name: string) =>
    name === DIRECT_SOURCE ? "Direct visitors" : `${name.charAt(0).toUpperCase()}${name.slice(1)} readers`;
  const rate = (s: { reads: number; articleViews: number }) => pct(s.reads, s.articleViews);
  const solid = data.sources.filter((s) => s.articleViews >= ENOUGH_VIEWS);
  if (solid.length >= 2 && !data.filters.source) {
    const big = solid.reduce((a, b) => (b.articleViews > a.articleViews ? b : a));
    const best = solid.reduce((a, b) => (rate(b) > rate(a) ? b : a));
    if (big === best) {
      return (
        <>
          <b>{named(big.name)}</b> come most often and finish most often: <b>{rate(big)}%</b> of the time.
        </>
      );
    }
    return (
      <>
        <b>{named(best.name)}</b> finish most often, <b>{rate(best)}%</b> of the time. <b>{named(big.name)}</b> come
        most often, and <b>{rate(big)}%</b> of their article views are read.
      </>
    );
  }
  const lead = data.topPages.map(pageRow).filter((p) => p.articleViews > 0)[0];
  if (lead) {
    return (
      <>
        Most of these views went to <b>“{lead.name}”</b>, and <b>{rate(lead)}%</b> of them were read.
      </>
    );
  }
  if (data.totals.views > 0) {
    return (
      <>
        Visits are counted, but no page is marked up as an article. Add <code>data-okur-article</code> and{" "}
        <code>data-okur-end</code> to see who reads to the end.
      </>
    );
  }
  return "Try a longer window or remove a filter.";
}

export function pageRow(p: PageRow): BarRow {
  return {
    key: p.path,
    name: p.title ?? p.path,
    views: p.views,
    visitors: p.visitors,
    articleViews: p.readCount + p.skimCount + p.leftEarlyCount,
    reads: p.readCount,
    skims: p.skimCount,
    lefts: p.leftEarlyCount,
    medianEngagedMs: p.medianEngagedMs,
  };
}
