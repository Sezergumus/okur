// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { DailyPoint } from "@/db/dashboard";
import { EmptyMascot } from "./EmptyMascot";

export interface ChartReferenceLine {
  value: number;
  label: string;
}

export interface ChartHighlightBand {
  startDay: string;
  endDay?: string;
  label: string;
  tone?: "incident" | "event";
}

interface DailyTrafficChartProps {
  data: DailyPoint[];
  title?: string;
  compact?: boolean;
  periodSummary?: string;
  periodDelta?: { label: string; trend: "up" | "down" | "flat" } | null;
  referenceLine?: ChartReferenceLine;
  bands?: ChartHighlightBand[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function formatAxisBucket(iso: string): string {
  const tIdx = iso.indexOf("T");
  if (tIdx !== -1) {
    // Format YYYY-MM-DDTHH:00Z -> HH:00
    return iso.slice(tIdx + 1, tIdx + 6);
  }
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const monthIdx = Number.parseInt(parts[1] ?? "1", 10) - 1;
  const dayNum = Number.parseInt(parts[2] ?? "1", 10);
  return `${MONTHS[monthIdx] ?? parts[1]} ${dayNum}`;
}

function formatTooltipBucket(iso: string): string {
  const tIdx = iso.indexOf("T");
  if (tIdx !== -1) {
    const datePart = iso.slice(0, tIdx);
    const hourPart = iso.slice(tIdx + 1, tIdx + 6);
    return `${formatAxisBucket(datePart)} · ${hourPart} UTC`;
  }
  return `${formatAxisBucket(iso)} · UTC`;
}

function niceMax(raw: number): number {
  if (raw <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = Math.ceil(raw / (step * magnitude)) * step * magnitude;
    if (candidate >= raw) return candidate;
  }
  return raw;
}

export function DailyTrafficChart({
  data,
  title,
  compact = false,
  periodSummary,
  periodDelta,
  referenceLine,
  bands = [],
}: DailyTrafficChartProps) {
  const gradId = useId().replace(/:/g, "");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(920);
  const [measured, setMeasured] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const isHourly = Boolean(data[0]?.day.includes("T"));
  const resolvedTitle =
    title ?? (isHourly ? "Visitors and views per hour" : "Visitors and views per day");

  useIsomorphicLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) {
        setWidth(Math.max(280, w));
        setMeasured(true);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = compact ? 206 : width < 600 ? 206 : 268;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 22;
  const padBottom = 26;
  const plotW = Math.max(1, width - padLeft - padRight);
  const plotH = Math.max(1, height - padTop - padBottom);

  const rawMax = data.reduce(
    (acc, pt) => Math.max(acc, pt.views, pt.visitors),
    referenceLine ? referenceLine.value : 0
  );
  const yMax = niceMax(rawMax);
  const yTicks = [0, yMax / 2, yMax];

  const count = Math.max(1, data.length);
  const slotW = plotW / count;
  const barW = Math.max(2, Math.min(28, slotW * 0.62));
  const barRadius = Math.min(3, Math.max(1, barW * 0.16));

  const xCenter = (index: number) => padLeft + index * slotW + slotW / 2;
  const yPos = (value: number) => padTop + plotH - (value / yMax) * plotH;
  const baselineY = padTop + plotH;

  const visitorLine = data
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xCenter(i).toFixed(1)} ${yPos(pt.visitors).toFixed(1)}`)
    .join(" ");

  const visitorArea =
    data.length > 1
      ? `${visitorLine} L ${xCenter(data.length - 1).toFixed(1)} ${baselineY.toFixed(1)} L ${xCenter(0).toFixed(1)} ${baselineY.toFixed(1)} Z`
      : "";

  const nonZeroPoints = data.reduce((n, pt) => (pt.visitors > 0 ? n + 1 : n), 0);
  const showStaticDots = data.length <= 2 || nonZeroPoints === 1;

  const labelStride = Math.max(1, Math.ceil(92 / slotW));
  const activePoint = activeIdx !== null ? data[activeIdx] : null;
  const activeX = activeIdx !== null ? xCenter(activeIdx) : 0;
  const tooltipAlignRight = activeX > width * 0.65;

  const totalViews = data.reduce((sum, pt) => sum + pt.views, 0);
  let peakIdx = -1;
  let peakViews = 0;
  data.forEach((pt, idx) => {
    if (pt.views > peakViews) {
      peakViews = pt.views;
      peakIdx = idx;
    }
  });
  const peakPoint = peakIdx >= 0 ? data[peakIdx] ?? null : null;

  const resolvedBands = bands
    .map((band) => {
      const startIdx = data.findIndex((pt) => pt.day === band.startDay);
      if (startIdx < 0) return null;
      const endIdx = band.endDay
        ? Math.max(startIdx, data.findIndex((pt) => pt.day === band.endDay))
        : startIdx;
      const x1 = padLeft + startIdx * slotW;
      const x2 = padLeft + (endIdx + 1) * slotW;
      return {
        ...band,
        startIdx,
        endIdx,
        x: x1,
        w: Math.max(4, x2 - x1),
        cx: (x1 + x2) / 2,
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);

  const activeBand =
    activeIdx !== null
      ? resolvedBands.find((b) => activeIdx >= b.startIdx && activeIdx <= b.endIdx) ?? null
      : null;

  const chartSummary =
    rawMax > 0 && peakPoint
      ? `${resolvedTitle}: ${totalViews.toLocaleString()} total views across ${data.length} intervals. Peak ${formatTooltipBucket(peakPoint.day)} with ${peakPoint.visitors.toLocaleString()} visitors and ${peakPoint.views.toLocaleString()} views. Use Left and Right arrow keys to inspect each interval.`
      : resolvedTitle;

  const handleChartKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (data.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIdx((prev) => (prev === null ? 0 : Math.min(data.length - 1, prev + 1)));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIdx((prev) => (prev === null ? data.length - 1 : Math.max(0, prev - 1)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIdx(data.length - 1);
    } else if (e.key === "Escape") {
      setActiveIdx(null);
    }
  };

  return (
    <section className="okur-block">
      <div className="okur-block-head">
        <div className="okur-chart-head-left">
          <h2 className="okur-block-title">{resolvedTitle}</h2>
          {periodSummary && (
            <span className="okur-chart-summary-pill">
              <span>{periodSummary}</span>
              {periodDelta && (
                <span className="okur-delta" data-trend={periodDelta.trend}>
                  {periodDelta.label}
                </span>
              )}
            </span>
          )}
        </div>
        <div className="okur-chart-readout" aria-live="polite">
          {activePoint ? (
            <>
              <strong>{formatTooltipBucket(activePoint.day)}</strong>
              <span>
                <span className="okur-swatch okur-swatch-line" />
                {activePoint.visitors.toLocaleString()} visitors
              </span>
              <span>
                <span className="okur-swatch okur-swatch-bar" />
                {activePoint.views.toLocaleString()} views
              </span>
              {activeBand && (
                <span className="okur-chart-band-tag" data-tone={activeBand.tone ?? "event"}>
                  {activeBand.label}
                </span>
              )}
            </>
          ) : (
            <>
              <span>
                <span className="okur-swatch okur-swatch-line" />
                Visitors
              </span>
              <span>
                <span className="okur-swatch okur-swatch-bar" />
                Views
              </span>
              {referenceLine && referenceLine.value > 0 && (
                <span>
                  <span className="okur-swatch okur-swatch-ref" />
                  {referenceLine.label}
                </span>
              )}
              {peakPoint && peakViews > 0 && (
                <span className="okur-chart-peak-legend">
                  <span className="okur-peak-legend-dot" aria-hidden="true" />
                  Peak {formatAxisBucket(peakPoint.day)} ({peakPoint.views.toLocaleString()})
                </span>
              )}
            </>
          )}
        </div>
      </div>

      <div
        ref={wrapRef}
        className="okur-chart-wrap"
        style={rawMax > 0 ? { minHeight: height } : undefined}
      >
        {rawMax === 0 ? (
          <EmptyMascot size="sm" title="No pageviews recorded in this window yet" />
        ) : (
          <>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              width={width}
              height={height}
              role="img"
              tabIndex={0}
              aria-label={chartSummary}
              onKeyDown={handleChartKeyDown}
              onBlur={() => setActiveIdx(null)}
              onMouseLeave={() => setActiveIdx(null)}
              style={{
                display: "block",
                touchAction: "pan-y",
                opacity: measured ? 1 : 0,
                transition: "opacity 120ms ease",
              }}
            >
              <defs>
                <linearGradient id={`okur-beam-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.13" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                </linearGradient>
              </defs>

              {resolvedBands.map((band, bi) => (
                <g key={`band-${bi}`} className="okur-chart-band" data-tone={band.tone ?? "event"}>
                  <rect
                    x={band.x}
                    y={padTop}
                    width={band.w}
                    height={plotH}
                    rx={2}
                    className="okur-chart-band-fill"
                  />
                  <line
                    x1={band.x}
                    x2={band.x + band.w}
                    y1={padTop}
                    y2={padTop}
                    className="okur-chart-band-cap"
                  />
                </g>
              ))}

              {yTicks.map((tick) => {
                const y = yPos(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      x2={width - padRight}
                      y1={y}
                      y2={y}
                      stroke={tick === 0 ? "var(--rule-strong)" : "var(--rule)"}
                      strokeDasharray={tick === 0 ? undefined : "2 4"}
                    />
                    <text x={padLeft - 8} y={y + 4} textAnchor="end" className="okur-axis">
                      {Number.isInteger(tick) ? tick : tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {data.map((pt, i) => {
                const cx = xCenter(i);
                const barH = (pt.views / yMax) * plotH;
                const isActive = activeIdx === i;
                const isPeak = i === peakIdx && peakViews > 0;
                return (
                  <g key={pt.day}>
                    <rect
                      x={cx - barW / 2}
                      y={padTop + plotH - barH}
                      width={barW}
                      height={Math.max(0, barH)}
                      rx={barRadius}
                      ry={barRadius}
                      className="okur-bar"
                      data-active={isActive ? "true" : undefined}
                      data-peak={isPeak ? "true" : undefined}
                    />
                    {(i % labelStride === 0 || i === data.length - 1) &&
                      !(i !== data.length - 1 && data.length - 1 - i < labelStride / 2) && (
                        <text x={cx} y={height - 6} textAnchor="middle" className="okur-axis">
                          {formatAxisBucket(pt.day)}
                        </text>
                      )}
                  </g>
                );
              })}

              {referenceLine && referenceLine.value > 0 && referenceLine.value <= yMax && (
                <g className="okur-chart-ref" pointerEvents="none">
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={yPos(referenceLine.value)}
                    y2={yPos(referenceLine.value)}
                    className="okur-chart-ref-line"
                  />
                  <text
                    x={width - padRight - 2}
                    y={Math.max(padTop + 9, yPos(referenceLine.value) - 5)}
                    textAnchor="end"
                    className="okur-chart-ref-label"
                  >
                    {referenceLine.label}
                  </text>
                </g>
              )}

              {visitorArea && (
                <path d={visitorArea} fill={`url(#okur-beam-${gradId})`} pointerEvents="none" />
              )}

              {data.length > 1 && <path d={visitorLine} className="okur-line" />}

              {peakIdx >= 0 && peakPoint && peakViews > 0 && activeIdx === null && data.length >= 3 && (
                <g className="okur-chart-peak-marker" pointerEvents="none">
                  <circle
                    cx={xCenter(peakIdx)}
                    cy={padTop + plotH - (peakPoint.views / yMax) * plotH - 6}
                    r={3}
                    className="okur-peak-dot"
                  />
                  <text
                    x={xCenter(peakIdx)}
                    y={Math.max(11, padTop + plotH - (peakPoint.views / yMax) * plotH - 12)}
                    textAnchor="middle"
                    className="okur-peak-text"
                  >
                    {peakPoint.views.toLocaleString()}
                  </text>
                </g>
              )}

              {showStaticDots &&
                data.map((pt, i) =>
                  pt.visitors > 0 || data.length === 1 ? (
                    <circle
                      key={`dot-${pt.day}`}
                      cx={xCenter(i)}
                      cy={yPos(pt.visitors)}
                      r={3.5}
                      className="okur-dot"
                    />
                  ) : null
                )}

              {activePoint && activeIdx !== null && (
                <>
                  <line
                    x1={activeX}
                    x2={activeX}
                    y1={padTop}
                    y2={baselineY}
                    className="okur-crosshair"
                  />
                  <circle
                    cx={activeX}
                    cy={yPos(activePoint.visitors)}
                    r={4.5}
                    className="okur-dot okur-dot-active"
                  />
                </>
              )}

              {data.map((pt, i) => (
                <rect
                  key={`hit-${pt.day}`}
                  x={padLeft + i * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setActiveIdx(i)}
                  onPointerDown={() => setActiveIdx((prev) => (prev === i ? null : i))}
                />
              ))}
            </svg>

            {activePoint && activeIdx !== null && measured && (
              <div
                className="okur-chart-tooltip"
                data-align={tooltipAlignRight ? "right" : "left"}
                style={{
                  transform: tooltipAlignRight
                    ? `translate3d(${Math.round(Math.max(padLeft, activeX - 12))}px, 0, 0) translateX(-100%)`
                    : `translate3d(${Math.round(Math.min(width - 16, activeX + 12))}px, 0, 0)`,
                }}
                aria-hidden="true"
              >
                <div className="okur-chart-tooltip-date">{formatTooltipBucket(activePoint.day)}</div>
                <div className="okur-chart-tooltip-row">
                  <span>
                    <span className="okur-swatch okur-swatch-line" />
                    Visitors
                  </span>
                  <strong>{activePoint.visitors.toLocaleString()}</strong>
                </div>
                <div className="okur-chart-tooltip-row">
                  <span>
                    <span className="okur-swatch okur-swatch-bar" />
                    Views
                  </span>
                  <strong>{activePoint.views.toLocaleString()}</strong>
                </div>
                {activeBand && (
                  <div className="okur-chart-tooltip-band" data-tone={activeBand.tone ?? "event"}>
                    {activeBand.label}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
