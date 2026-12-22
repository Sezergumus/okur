// SPDX-License-Identifier: AGPL-3.0-only
import { DEFAULT_READING_WPM, READ_FRACTION } from "@/lib/reading";

interface ReadSkimBarProps {
  readCount: number;
  skimCount: number;
  leftEarlyCount: number;
  words: number | null;
  readingWpm?: number;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function ReadSkimBar({
  readCount,
  skimCount,
  leftEarlyCount,
  words,
  readingWpm = DEFAULT_READING_WPM,
}: ReadSkimBarProps) {
  const total = readCount + skimCount + leftEarlyCount;
  const readPct = pct(readCount, total);
  const skimPct = pct(skimCount, total);
  const leftPct = total > 0 ? Math.max(0, 100 - readPct - skimPct) : 0;

  return (
    <div>
      <div
        className="okur-outcome-bar"
        role="img"
        aria-label={`Read ${readPct}%, Skimmed ${skimPct}%, Left early ${leftPct}%`}
      >
        {readCount > 0 && (
          <div
            className="okur-outcome-seg-read"
            style={{ width: `${(readCount / total) * 100}%` }}
            title={`Read: ${readCount} (${readPct}%)`}
          />
        )}
        {skimCount > 0 && (
          <div
            className="okur-outcome-seg-skim"
            style={{ width: `${(skimCount / total) * 100}%` }}
            title={`Skimmed: ${skimCount} (${skimPct}%)`}
          />
        )}
        {leftEarlyCount > 0 && (
          <div
            className="okur-outcome-seg-left"
            style={{ width: `${(leftEarlyCount / total) * 100}%` }}
            title={`Left early: ${leftEarlyCount} (${leftPct}%)`}
          />
        )}
      </div>

      <div className="okur-outcome-legend">
        <div className="okur-outcome-stat">
          <div className="okur-kpi-label">
            <span className="okur-swatch" style={{ background: "var(--read)" }} />
            Read
          </div>
          <div className="okur-mono" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
            {readPct}%
          </div>
          <div className="okur-kpi-sub okur-mono">
            {readCount.toLocaleString()} of {total.toLocaleString()} views
          </div>
        </div>

        <div className="okur-outcome-stat">
          <div className="okur-kpi-label">
            <span className="okur-swatch" style={{ background: "var(--skim)" }} />
            Skimmed
          </div>
          <div className="okur-mono" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
            {skimPct}%
          </div>
          <div className="okur-kpi-sub okur-mono">
            {skimCount.toLocaleString()} reached end quickly
          </div>
        </div>

        <div className="okur-outcome-stat">
          <div className="okur-kpi-label">
            <span className="okur-swatch" style={{ background: "var(--left-early)" }} />
            Left early
          </div>
          <div className="okur-mono" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
            {leftPct}%
          </div>
          <div className="okur-kpi-sub okur-mono">
            {leftEarlyCount.toLocaleString()} stopped before end
          </div>
        </div>
      </div>

      <p className="okur-panel-note" style={{ marginTop: 12, marginBottom: 0 }}>
        Computed live from raw pageview rows: Read = end sentinel seen and engaged time at least{" "}
        {Math.round(READ_FRACTION * 100)}% of {readingWpm} wpm
        {words && words > 0
          ? ` (${Math.round(((READ_FRACTION * words) / readingWpm) * 60)}s for ${words.toLocaleString()} words)`
          : ""}
        . Skimmed = end sentinel seen below threshold.
      </p>
    </div>
  );
}
