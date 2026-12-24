// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef, useState } from "react";
import type { RhythmCell } from "@/db/dashboard";
import { f1, resetSvg, svgEl } from "./art/engrave";
import { isNarrow, useDrawing, useIsomorphicLayoutEffect } from "./art/use-drawing";

const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function group(cells: RhythmCell[], span: number) {
  const slots = new Map<number, { views: number; reads: number }>();
  for (const cell of cells) {
    if (cell.articleViews === 0) continue;
    const key = cell.dow * (24 / span) + Math.floor(cell.hour / span);
    const slot = slots.get(key) ?? { views: 0, reads: 0 };
    slot.views += cell.articleViews;
    slot.reads += cell.articleReads;
    slots.set(key, slot);
  }
  return slots;
}

/** A ring for the article views of an hour, filled as far as they were read. */
export function Rhythm({ cells }: { cells: RhythmCell[] }) {
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [span, setSpan] = useState(2);

  useIsomorphicLayoutEffect(() => {
    const query = window.matchMedia("(max-width:700px)");
    const sync = () => setSpan(query.matches ? 3 : 2);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const slots = group(cells, span);
  const perDay = 24 / span;
  let best: number | null = null;
  for (const [key, slot] of slots) {
    if (slot.reads > 0 && (best === null || slot.reads > slots.get(best)!.reads)) best = key;
  }

  useDrawing(box, (w) => {
    const svg = svgRef.current;
    if (!svg) return;
    const left = 44;
    const step = (w - left) / perDay;
    const R = Math.min(step * 0.47, isNarrow() ? 17 : 27);
    const rowH = R * 2 + 4;
    const H = 7 * rowH + 30;
    const most = Math.max(1, ...Array.from(slots.values(), (s) => s.views));
    resetSvg(svg, w, H);
    SHORT.forEach((name, i) => svgEl(svg, "text", { x: 0, y: f1(i * rowH + rowH / 2 + 5) }, name));
    for (let h = 0; h < 24; h += 6) {
      svgEl(
        svg,
        "text",
        { x: f1(left + (h / span) * step + step / 2), y: H - 6, "text-anchor": "middle" },
        clock(h)
      );
    }
    for (let q = 0; q < 7 * perDay; q += 1) {
      const slot = slots.get(q);
      const cx = f1(left + ((q % perDay) + 0.5) * step);
      const cy = f1(Math.floor(q / perDay) * rowH + rowH / 2);
      if (!slot) {
        svgEl(svg, "circle", { cx, cy, r: 1.2, fill: "var(--line)" });
        continue;
      }
      const r = Math.max(2.4, R * Math.sqrt(slot.views / most));
      const ring = svgEl(svg, "circle", { cx, cy, r: f1(r), fill: "transparent", stroke: "var(--ink)", "stroke-width": 1.2 });
      if (slot.reads > 0) {
        svgEl(svg, "circle", {
          cx,
          cy,
          r: f1(Math.max(1.2, (r - 0.6) * Math.sqrt(slot.reads / slot.views))),
          fill: "var(--read)",
          stroke: "var(--ink)",
          "stroke-width": 0.7,
          "pointer-events": "none",
        });
      }
      const hour = (q % perDay) * span;
      svgEl(ring, "title", {}, `${LONG[Math.floor(q / perDay)]} from ${clock(hour)}: ${slot.reads} of ${slot.views} read`);
    }
  });

  return (
    <section className="when-read">
      <div className="head">
        <h2>When they read</h2>
      </div>
      <p className="cap">
        {slots.size === 0
          ? "No article views in this window."
          : `Each ring is ${span === 3 ? "three" : "two"} hours of article views, filled by how many were read.${
              best === null
                ? ""
                : ` Most reading happens on ${LONG[Math.floor(best / perDay)]} around ${clock((best % perDay) * span)} UTC.`
            }`}
      </p>
      <div ref={box}>
        <svg id="rhythm" ref={svgRef} role="img" aria-label="Article views and reads by weekday and hour" />
      </div>
    </section>
  );
}
