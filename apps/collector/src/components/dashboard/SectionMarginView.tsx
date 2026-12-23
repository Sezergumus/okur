// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import type { SectionDwellRow } from "@/db/dashboard";
import { formatDuration, humanizeSectionId } from "@/lib/reading";
import { EmptyMascot } from "./EmptyMascot";

interface SectionMarginViewProps {
  sections: SectionDwellRow[];
}

type DwellMetricMode = "total" | "density";

function densityMsPer100Words(dwellMs: number, words: number | null): number {
  if (!words || words <= 0) return dwellMs;
  return Math.round((dwellMs / words) * 100);
}

export function SectionMarginView({ sections }: SectionMarginViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<DwellMetricMode>("total");

  if (sections.length === 0) {
    return (
      <EmptyMascot size="sm" title="No section dwell records for this path yet">
        Mark the article root with <code className="okur-mono">data-okur-article</code>, wrap
        headings in <code className="okur-mono">&lt;section&gt;</code> elements, and place a{" "}
        <code className="okur-mono">data-okur-end</code> sentinel at the end of the post.
      </EmptyMascot>
    );
  }

  const hasSectionWords = sections.some((s) => Boolean(s.words && s.words > 0));
  const useDensity = mode === "density" && hasSectionWords;

  const metricFor = (s: SectionDwellRow) =>
    useDensity ? densityMsPer100Words(s.medianDwellMs, s.words) : s.medianDwellMs;
  const p75For = (s: SectionDwellRow) =>
    useDensity ? densityMsPer100Words(s.p75DwellMs, s.words) : s.p75DwellMs;

  const maxMedian = sections.reduce((acc, s) => Math.max(acc, metricFor(s)), 1);
  const maxScale = sections.reduce(
    (acc, s) => Math.max(acc, p75For(s), metricFor(s)),
    maxMedian
  );
  const totalMedianSum = sections.reduce((acc, s) => acc + s.medianDwellMs, 0);

  let peakSectionId: string | null = null;
  let peakVal = 0;
  for (const s of sections) {
    const val = metricFor(s);
    if (s.engagedReaders >= 2 && val > peakVal) {
      peakVal = val;
      peakSectionId = s.sectionId;
    }
  }

  const reachList = sections.map((s) =>
    s.viewsWithSections > 0 ? Math.round((s.engagedReaders / s.viewsWithSections) * 100) : 0
  );

  // Convert reachPct (0..100) into half-width inside a 36px-wide SVG shaft (2px..11px)
  const halfShaft = (pct: number) => 2 + (Math.max(0, Math.min(100, pct)) / 100) * 9;

  const inspectedId = selectedId ?? peakSectionId ?? sections[0]?.sectionId ?? null;
  const inspectedIdx = Math.max(
    0,
    sections.findIndex((s) => s.sectionId === inspectedId)
  );
  const inspectedSection = sections[inspectedIdx] ?? sections[0]!;
  const inspectedReach = reachList[inspectedIdx] ?? 0;
  const prevInspectedReach = inspectedIdx > 0 ? (reachList[inspectedIdx - 1] ?? inspectedReach) : null;
  const dropFromPrev = prevInspectedReach !== null ? inspectedReach - prevInspectedReach : null;
  const inspectedShare =
    totalMedianSum > 0 ? Math.round((inspectedSection.medianDwellMs / totalMedianSum) * 100) : 0;
  const inspectedTitle =
    inspectedSection.title || humanizeSectionId(inspectedSection.sectionId);

  return (
    <div className="okur-margin-layout">
      <div className="okur-margin-sheet">
        {hasSectionWords && (
          <div className="okur-margin-mode-bar">
            <span className="okur-mono okur-muted" style={{ fontSize: "0.72rem" }}>
              Margin metric:
            </span>
            <div className="okur-segmented okur-segmented-sm" role="group" aria-label="Dwell metric">
              <button
                type="button"
                aria-pressed={!useDensity}
                onClick={() => setMode("total")}
              >
                Total dwell
              </button>
              <button
                type="button"
                aria-pressed={useDensity}
                onClick={() => setMode("density")}
              >
                Per 100 words
              </button>
            </div>
          </div>
        )}

        <div className="okur-margin-header">
          <div style={{ display: "flex", justifyContent: "space-between", paddingRight: 12 }}>
            <span>{useDensity ? "Pace (/100w)" : "Margin dwell (median)"}</span>
            <span>scale {formatDuration(maxScale)}</span>
          </div>
          <div style={{ textAlign: "center" }} title="Reader depth tunnel (narrows with drop-off)">
            Depth
          </div>
          <div style={{ paddingLeft: 14 }}>Article heading skeleton</div>
        </div>

        {sections.map((section, index) => {
          const displayTitle = section.title || humanizeSectionId(section.sectionId);
          const reachPct = reachList[index] ?? 0;
          const prevReachPct = index === 0 ? Math.max(reachPct, 100) : (reachList[index - 1] ?? reachPct);
          const nextReachPct =
            index < sections.length - 1 ? (reachList[index + 1] ?? reachPct) : Math.max(6, reachPct * 0.85);

          const topHalf = halfShaft((prevReachPct + reachPct) / 2);
          const midHalf = halfShaft(reachPct);
          const botHalf = halfShaft((reachPct + nextReachPct) / 2);

          const curVal = metricFor(section);
          const curP75 = p75For(section);
          const barPct = maxScale > 0 ? Math.min(100, (curVal / maxScale) * 100) : 0;
          const p75Pct = maxScale > 0 ? Math.min(100, (curP75 / maxScale) * 100) : 0;
          const sharePct =
            totalMedianSum > 0 ? Math.round((section.medianDwellMs / totalMedianSum) * 100) : 0;
          const isPeak = section.sectionId === peakSectionId;
          const isSelected = selectedId === section.sectionId;
          const isInspected = inspectedSection.sectionId === section.sectionId;

          const funnelPoints = `${(18 - topHalf).toFixed(1)},0 ${(18 + topHalf).toFixed(1)},0 ${(18 + midHalf).toFixed(1)},50 ${(18 + botHalf).toFixed(1)},100 ${(18 - botHalf).toFixed(1)},100 ${(18 - midHalf).toFixed(1)},50`;

          return (
            <div
              key={section.sectionId}
              className="okur-margin-row"
              data-selected={isSelected ? "true" : "false"}
              data-inspected={isInspected ? "true" : "false"}
              aria-expanded={isSelected}
              aria-label={`${displayTitle}, ${formatDuration(curVal)} ${useDensity ? "per 100 words" : "median dwell"}, ${reachPct}% reached`}
              onClick={() => setSelectedId(isSelected ? null : section.sectionId)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId(isSelected ? null : section.sectionId);
                }
              }}
            >
              <div className="okur-margin-gutter">
                <div className="okur-dwell-track" aria-hidden="true">
                  {p75Pct > barPct && (
                    <div
                      className="okur-dwell-p75"
                      style={{ transform: `scaleX(${(p75Pct / 100).toFixed(4)})` }}
                    />
                  )}
                  <div
                    className="okur-dwell-bar"
                    style={{
                      transform: `scaleX(${(barPct / 100).toFixed(4)})`,
                      opacity: curVal > 0 ? 1 : 0.25,
                    }}
                  />
                </div>
                <span className="okur-dwell-value">
                  {formatDuration(curVal)}
                </span>
              </div>

              <div className="okur-tunnel-col" aria-hidden="true">
                <svg
                  className="okur-tunnel-svg"
                  viewBox="0 0 36 100"
                  preserveAspectRatio="none"
                >
                  <polygon points={funnelPoints} className="okur-tunnel-shaft" />
                  <polyline
                    points={`${(18 - topHalf).toFixed(1)},0 ${(18 - midHalf).toFixed(1)},50 ${(18 - botHalf).toFixed(1)},100`}
                    className="okur-tunnel-wall"
                  />
                  <polyline
                    points={`${(18 + topHalf).toFixed(1)},0 ${(18 + midHalf).toFixed(1)},50 ${(18 + botHalf).toFixed(1)},100`}
                    className="okur-tunnel-wall"
                  />
                </svg>
                <div
                  className="okur-tunnel-node"
                  data-peak={isPeak ? "true" : "false"}
                  style={{
                    opacity: Math.max(0.4, reachPct / 100),
                  }}
                />
              </div>

              <div className="okur-skeleton-col">
                <div className="okur-skeleton-heading-line">
                  <span className="okur-skeleton-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="okur-skeleton-title">{displayTitle}</span>
                  {isPeak && (
                    <span className="okur-tag okur-tag-highlight">
                      {useDensity ? "Densest read" : "Slowest read"}
                    </span>
                  )}
                  <ChevronRight
                    size={14}
                    className="okur-margin-chevron"
                    aria-hidden="true"
                  />
                </div>

                <div className="okur-skeleton-meta">
                  <span>
                    {reachPct}% reached ({section.engagedReaders}/{section.viewsWithSections} views)
                  </span>
                  <span>#{section.sectionId}</span>
                  <span>{sharePct}% of dwell</span>
                  {section.words ? <span>{section.words} words</span> : null}
                </div>

                <div
                  className="okur-skeleton-detail-wrap"
                  data-open={isSelected ? "true" : "false"}
                  aria-hidden={!isSelected}
                >
                  <div className="okur-skeleton-detail-inner">
                    <div className="okur-skeleton-detail">
                      <span>Active median: {formatDuration(section.medianDwellMs)}</span>
                      <span>Active P75: {formatDuration(section.p75DwellMs)}</span>
                      <span>All views median: {formatDuration(section.allReadersMedianMs)}</span>
                      {section.words ? (
                        <span>
                          Pace: {formatDuration(densityMsPer100Words(section.medianDwellMs, section.words))} / 100w
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <aside className="okur-section-inspector" aria-label="Section inspector">
        <div className="okur-inspector-head">
          <span>Section inspector</span>
          <span className="okur-mono">#{inspectedSection.sectionId}</span>
        </div>

        <div className="okur-inspector-title-row">
          <h3 className="okur-inspector-title">
            <span className="okur-inspector-num">{String(inspectedIdx + 1).padStart(2, "0")}</span>
            {inspectedTitle}
          </h3>
          {inspectedSection.sectionId === peakSectionId && (
            <span className="okur-tag okur-tag-highlight">
              {useDensity ? "Densest" : "Slowest"}
            </span>
          )}
        </div>

        <div className="okur-minimap-block" aria-label="Article section minimap">
          <div className="okur-minimap-label">
            <span>Heading map</span>
            <span>{sections.length} sections</span>
          </div>
          <div className="okur-minimap-dots">
            {sections.map((sec, idx) => {
              const secReach = reachList[idx] ?? 0;
              const secActive = sec.sectionId === inspectedSection.sectionId;
              const secPeak = sec.sectionId === peakSectionId;
              const secTitle = sec.title || humanizeSectionId(sec.sectionId);
              return (
                <button
                  key={sec.sectionId}
                  type="button"
                  className="okur-minimap-dot"
                  data-active={secActive ? "true" : undefined}
                  data-peak={secPeak ? "true" : undefined}
                  title={`${String(idx + 1).padStart(2, "0")} ${secTitle} (${secReach}% reached)`}
                  aria-label={`Inspect section ${idx + 1}: ${secTitle}`}
                  onClick={() => setSelectedId(sec.sectionId)}
                >
                  <span
                    className="okur-minimap-bar"
                    style={{ height: `${Math.max(24, secReach)}%` }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <dl className="okur-inspector-ledger">
          <div>
            <dt>Active median</dt>
            <dd>{formatDuration(inspectedSection.medianDwellMs)}</dd>
          </div>
          <div>
            <dt>Active P75</dt>
            <dd>{formatDuration(inspectedSection.p75DwellMs)}</dd>
          </div>
          <div>
            <dt>All views median</dt>
            <dd>{formatDuration(inspectedSection.allReadersMedianMs)}</dd>
          </div>
          {inspectedSection.words ? (
            <div>
              <dt>Pace / 100w</dt>
              <dd>
                {formatDuration(
                  densityMsPer100Words(inspectedSection.medianDwellMs, inspectedSection.words)
                )}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>Reader reach</dt>
            <dd>
              {inspectedReach}% ({inspectedSection.engagedReaders}/{inspectedSection.viewsWithSections})
            </dd>
          </div>
          <div>
            <dt>Drop from prev</dt>
            <dd
              className={
                dropFromPrev !== null && dropFromPrev <= -10 ? "okur-inspector-drop" : undefined
              }
            >
              {dropFromPrev === null
                ? "Opening section"
                : dropFromPrev === 0
                  ? "0 pt"
                  : `${dropFromPrev > 0 ? "+" : ""}${dropFromPrev} pt`}
            </dd>
          </div>
          <div>
            <dt>Share of dwell</dt>
            <dd>{inspectedShare}%</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
