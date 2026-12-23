// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useMemo, useState } from "react";
import type { RhythmCell } from "@/db/dashboard";

interface ReadingRhythmHeatmapProps {
  cells: RhythmCell[];
  windowLabel: string;
}

type RhythmMetric = "views" | "readRate";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
/** Fewer article views than this say too little to call a slot the best one. */
const MIN_RANKED_ARTICLE_VIEWS = 5;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const HOUR_TICKS = [0, 4, 8, 12, 16, 20];

function formatHour(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

function intensityLevel(ratio: number): number {
  if (ratio <= 0) return 0;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.78) return 3;
  return 4;
}

export function ReadingRhythmHeatmap({ cells, windowLabel }: ReadingRhythmHeatmapProps) {
  const [metric, setMetric] = useState<RhythmMetric>("views");
  const [hovered, setHovered] = useState<RhythmCell | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, RhythmCell>();
    for (const c of cells) {
      map.set(`${c.dow}-${c.hour}`, c);
    }
    return map;
  }, [cells]);

  const hasArticleReads = useMemo(
    () => cells.some((c) => c.articleViews > 0),
    [cells]
  );

  const maxViews = useMemo(
    () => cells.reduce((m, c) => Math.max(m, c.views), 0),
    [cells]
  );

  const bestSlot = useMemo(() => {
    if (cells.length === 0) return null;
    if (metric === "readRate" && hasArticleReads) {
      const candidates = cells.filter((c) => c.articleViews >= MIN_RANKED_ARTICLE_VIEWS);
      return candidates.reduce<RhythmCell | null>((best, c) => {
        const rate = c.articleReads / Math.max(1, c.articleViews);
        const bestRate = best ? best.articleReads / Math.max(1, best.articleViews) : -1;
        if (!best || rate > bestRate || (rate === bestRate && c.articleViews > best.articleViews)) {
          return c;
        }
        return best;
      }, null);
    }
    return cells.reduce<RhythmCell | null>(
      (best, c) => (!best || c.views > best.views ? c : best),
      null
    );
  }, [cells, metric, hasArticleReads]);

  if (maxViews === 0) {
    return null;
  }

  const effectiveMetric: RhythmMetric =
    metric === "readRate" && hasArticleReads ? "readRate" : "views";

  const bestReadRate =
    bestSlot && bestSlot.articleViews > 0
      ? Math.round((bestSlot.articleReads / bestSlot.articleViews) * 100)
      : null;

  return (
    <section className="okur-block okur-rhythm-block" aria-label="Reading rhythm heatmap">
      <div className="okur-block-head">
        <div className="okur-rhythm-head-left">
          <h2 className="okur-block-title">Reading rhythm</h2>
          {bestSlot && (
            <span className="okur-rhythm-callout">
              {effectiveMetric === "readRate" && bestReadRate !== null
                ? `Highest completion: ${DAYS[bestSlot.dow]} ${formatHour(bestSlot.hour)} UTC (${bestReadRate}% read)`
                : `Busiest slot: ${DAYS[bestSlot.dow]} ${formatHour(bestSlot.hour)} UTC (${bestSlot.views.toLocaleString()} views)`}
            </span>
          )}
        </div>

        <div className="okur-rhythm-controls">
          <div className="okur-rhythm-readout" aria-live="polite">
            {hovered ? (
              <span>
                <strong>
                  {DAYS[hovered.dow]} {formatHour(hovered.hour)} UTC
                </strong>{" "}
                · {hovered.views.toLocaleString()} views
                {hovered.articleViews > 0
                  ? ` · ${Math.round((hovered.articleReads / hovered.articleViews) * 100)}% read`
                  : ""}
              </span>
            ) : (
              <span>{windowLabel} · UTC day and hour</span>
            )}
          </div>

          {hasArticleReads && (
            <div className="okur-segmented okur-segmented-sm" role="group" aria-label="Rhythm metric">
              <button
                type="button"
                aria-pressed={effectiveMetric === "views"}
                onClick={() => setMetric("views")}
              >
                Volume
              </button>
              <button
                type="button"
                aria-pressed={effectiveMetric === "readRate"}
                onClick={() => setMetric("readRate")}
              >
                Read rate
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="okur-rhythm-wrap" onMouseLeave={() => setHovered(null)}>
        <div className="okur-rhythm-hours" aria-hidden="true">
          <span />
          {HOURS.map((h) => (
            <span key={h} className="okur-rhythm-hour-label">
              {HOUR_TICKS.includes(h) ? String(h).padStart(2, "0") : ""}
            </span>
          ))}
        </div>

        <div className="okur-rhythm-rows" role="grid" aria-label="Reading activity by weekday and hour">
          {DAYS.map((dayLabel, dow) => (
            <div key={dayLabel} className="okur-rhythm-row" role="row">
              <span className="okur-rhythm-day" role="rowheader">
                {dayLabel}
              </span>
              {HOURS.map((hour) => {
                const cell = cellMap.get(`${dow}-${hour}`) ?? {
                  dow,
                  hour,
                  views: 0,
                  articleViews: 0,
                  articleReads: 0,
                };
                const ratio =
                  effectiveMetric === "readRate"
                    ? cell.articleViews > 0
                      ? cell.articleReads / cell.articleViews
                      : 0
                    : maxViews > 0
                      ? cell.views / maxViews
                      : 0;
                // A measured 0% read rate stays distinct from hours without article views.
                const measuredZero =
                  effectiveMetric === "readRate" && cell.articleViews > 0 && ratio === 0;
                const level = measuredZero ? 1 : intensityLevel(ratio);
                const isBest = bestSlot?.dow === dow && bestSlot?.hour === hour;
                const readPct =
                  cell.articleViews > 0
                    ? Math.round((cell.articleReads / cell.articleViews) * 100)
                    : null;

                return (
                  <button
                    key={hour}
                    type="button"
                    role="gridcell"
                    className="okur-rhythm-cell"
                    data-metric={effectiveMetric}
                    data-level={level}
                    data-best={isBest ? "true" : undefined}
                    onMouseEnter={() => setHovered(cell)}
                    onFocus={() => setHovered(cell)}
                    aria-label={`${dayLabel} ${formatHour(hour)} UTC: ${cell.views} views${readPct !== null ? `, ${readPct}% read rate` : ""}`}
                  />
                );
              })}
            </div>
          ))}
        </div>

        <div className="okur-rhythm-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="okur-rhythm-swatch"
              data-metric={effectiveMetric}
              data-level={lvl}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </section>
  );
}
