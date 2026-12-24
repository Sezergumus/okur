// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useState } from "react";
import type { SectionDwellRow } from "@/db/dashboard";
import { formatNumber, pct } from "@/lib/format";
import { formatDuration, humanizeSectionId } from "@/lib/reading";
import { Shafts } from "./Shafts";

type Depth = "total" | "density";

const perHundred = (ms: number, words: number) => (ms / words) * 100;

/** One shaft per section: deeper is longer, narrower is fewer readers. The lantern hangs where they stayed longest. */
export function SectionShafts({ sections }: { sections: SectionDwellRow[] }) {
  const hasWords = sections.every((s) => s.words && s.words > 0);
  const [chosen, setDepth] = useState<Depth>("total");
  const [picked, setPicked] = useState<number | null>(null);
  const depth = hasWords ? chosen : "total";

  if (sections.length === 0) {
    return (
      <>
        <div className="head wide">
          <h2>Where they slowed down</h2>
        </div>
        <p className="detail first">
          Nothing recorded yet. Put <code>data-okur-article</code> on the article, wrap each heading and
          its text in a <code>&lt;section&gt;</code>, and place <code>data-okur-end</code> after the last
          one.
        </p>
      </>
    );
  }

  const value = (s: SectionDwellRow) =>
    depth === "density" ? perHundred(s.medianDwellMs, s.words ?? 1) : s.medianDwellMs;
  const show = (s: SectionDwellRow) =>
    depth === "density" ? `${(value(s) / 1000).toFixed(1)}s` : formatDuration(s.medianDwellMs);
  const most = Math.max(1, ...sections.map(value));
  const longest = sections.findIndex((s) => value(s) === most);
  const at = picked !== null && sections[picked] ? picked : Math.max(0, longest);
  const section = sections[at]!;
  const next = sections[at + 1];
  const name = (s: SectionDwellRow) => s.title || humanizeSectionId(s.sectionId);
  const lost = next ? section.engagedReaders - next.engagedReaders : 0;

  return (
    <>
      <div className="head wide">
        <h2>Where they slowed down</h2>
        {hasWords && (
          <div className="seg" id="depth" role="group" aria-label="Depth shows">
            {(
              [
                ["total", "Time spent"],
                ["density", "Per 100 words"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={depth === key}
                onClick={() => {
                  setDepth(key);
                  setPicked(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <Shafts
        deep={310}
        selected={at}
        onSelect={setPicked}
        items={sections.map((s, i) => {
          const reach = s.viewsWithSections > 0 ? s.engagedReaders / s.viewsWithSections : 0;
          return {
            title: name(s),
            below: `${Math.round(reach * 100)}% got here`,
            kind: "lit",
            lamp: i === longest && s.medianDwellMs > 0,
            width: reach,
            depth: value(s) / most,
            figure: show(s),
          };
        })}
      />
      <p className="detail" aria-live="polite">
        <b>{name(section)}</b>
        {section.words ? ` is ${formatNumber(section.words)} words. ` : ": "}
        {section.engagedReaders === 0 ? (
          "Nobody got this far."
        ) : (
          <>
            Half of its readers stayed {formatDuration(section.medianDwellMs)} or longer, a quarter{" "}
            {formatDuration(section.p75DwellMs)} or longer.{" "}
            {section.words
              ? `That is ${(perHundred(section.medianDwellMs, section.words) / 1000).toFixed(1)}s per 100 words. `
              : ""}
            {!next && `${pct(section.engagedReaders, section.viewsWithSections)}% of visits reached this last part.`}
            {next && lost > 0 && (
              <>
                <b>
                  {formatNumber(lost)} {lost === 1 ? "visit" : "visits"}
                </b>{" "}
                ended here.
              </>
            )}
            {next && lost <= 0 && "Everyone who got here went on."}
          </>
        )}
      </p>
    </>
  );
}
