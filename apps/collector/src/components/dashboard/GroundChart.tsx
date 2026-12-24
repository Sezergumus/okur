// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef, useState } from "react";
import type { ArticleLaunch, DailyPoint } from "@/db/dashboard";
import { formatDay, formatLongDay, formatNumber, pct } from "@/lib/format";
import { f1, resetSvg, svgEl } from "./art/engrave";
import { drawRock, drawShaft, drawTurf, shaftLight, shaftPath, type Quiet } from "./art/ground";
import { isNarrow, pagePad, useDrawing } from "./art/use-drawing";
import { Swatch } from "./bits";

type Measure = "read" | "visitors" | "views";

interface GroundChartProps {
  title: string;
  points: DailyPoint[];
  hourly: boolean;
  visitors: number;
  views: number;
  launches?: ArticleLaunch[];
}

interface Column {
  point: DailyPoint;
  /** Buckets before the newest one. */
  ago: number;
  x: number;
  w: number;
  up: number;
  down: number;
  launch?: string;
}

interface Drawn {
  columns: Column[];
  x0: number;
  step: number;
  G: number;
  unit: number;
  top: number;
}

const short = (text: string, most: number): string =>
  text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text;

const hourLabel = (iso: string, plus = 0): string =>
  `${String((Number(iso.slice(11, 13)) + plus) % 24).padStart(2, "0")}:00`;

/** Lines on the scale: a round step, two or three of them. */
function niceStep(max: number): number {
  const power = 10 ** Math.floor(Math.log10(max || 1));
  const step = [1, 2, 2.5, 5, 10].find((k) => k * power >= max / 2.4) ?? 10;
  return Math.max(1, Math.round(step * power));
}

/** What stayed on the surface stands above the ground line, what was read lies below it. */
export function GroundChart({ title, points, hourly, visitors, views, launches = [] }: GroundChartProps) {
  const band = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rockRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const sayRef = useRef<HTMLParagraphElement>(null);
  const drawn = useRef<Drawn | null>(null);
  const picked = useRef(-1);

  const sum = points.reduce(
    (all, p) => ({
      articles: all.articles + p.articleViews,
      reads: all.reads + p.reads,
      skims: all.skims + p.skims,
      lefts: all.lefts + p.lefts,
    }),
    { articles: 0, reads: 0, skims: 0, lefts: 0 }
  );
  const [chosen, setMeasure] = useState<Measure>("read");
  // Without article markup there is nothing to read, only visits to count
  const canRead = sum.articles > 0 || views === 0;
  const measure = chosen === "read" && !canRead ? "views" : chosen;
  const reading = measure === "read";

  const mark = (index: number) => {
    const svg = svgRef.current;
    const tip = tipRef.current;
    const chart = drawn.current;
    if (!svg || !tip || !chart) return;
    svg.querySelector(".hover")?.remove();
    picked.current = index;
    const c = chart.columns[index];
    tip.hidden = !c;
    if (!c) return;

    const mid = c.x + c.w / 2;
    const g = svgEl(svg, "g", { class: "hover", "pointer-events": "none" });
    svgEl(g, "path", {
      d: `M${f1(mid)} ${f1(chart.G - c.up * chart.unit - 2)}V6`,
      stroke: "var(--ink)",
      "stroke-width": 1,
      "stroke-dasharray": "2 4",
    });
    if (c.down > 0) {
      svgEl(g, "path", {
        d: shaftPath(c.x - 4, chart.G, c.w + 8, c.down * chart.unit + 4, c.ago),
        fill: "none",
        stroke: "var(--cream)",
        "stroke-width": 1.5,
      });
    }

    const p = c.point;
    const head = document.createElement("b");
    head.textContent =
      (hourly
        ? `${formatDay(p.day)}, ${hourLabel(p.day)} to ${hourLabel(p.day, 1)}`
        : formatLongDay(p.day)) + (c.ago === 0 ? ", so far" : "");
    const lines = [
      p.articleViews > 0
        ? `${formatNumber(p.reads)} read, ${formatNumber(p.skims)} skimmed, ${formatNumber(p.lefts)} left early`
        : "No article views",
      ...(c.launch ? [`First visit to “${short(c.launch, 60)}”`] : []),
      `${formatNumber(p.visitors)} ${p.visitors === 1 ? "visitor" : "visitors"}, ${formatNumber(p.views)} ${p.views === 1 ? "view" : "views"}`,
    ];
    tip.replaceChildren(
      head,
      ...lines.flatMap((line, i) => (i === 0 ? [line] : [document.createElement("br"), line]))
    );
    const half = tip.offsetWidth / 2 + 8;
    tip.style.left = `${Math.max(half, Math.min(svg.clientWidth - half, mid))}px`;
    tip.style.top = `${Math.max(tip.offsetHeight + 4, chart.top + chart.G - c.up * chart.unit - 12)}px`;
  };

  useDrawing(band, (w) => {
    const box = band.current;
    const svg = svgRef.current;
    const rock = rockRef.current;
    if (!box || !svg || !rock) return;

    const small = isNarrow();
    const pad = pagePad();
    const gutter = Number.parseFloat(getComputedStyle(box).getPropertyValue("--gut")) || 0;
    const count = points.length;
    const x0 = pad + gutter;
    const x1 = w - pad;
    const step = (x1 - x0) / count;
    const cw = Math.max(2.4, Math.min(30, step * (count > 60 ? 0.74 : 0.6)));
    const columns: Column[] = points.map((point, i) => ({
      point,
      ago: count - 1 - i,
      x: x0 + step * i + (step - cw) / 2,
      w: cw,
      up: reading ? point.skims + point.lefts : measure === "visitors" ? point.visitors : point.views,
      down: reading ? point.reads : 0,
    }));
    const up = Math.max(1, ...columns.map((c) => c.up));
    const down = Math.max(1, ...columns.map((c) => c.down));

    // Both directions share one scale, so a deep shaft and a tall bar can be compared
    const head = small ? 40 : 66;
    const unit = (small ? 190 : 250) / (reading ? Math.max(up, (up + down) * 0.62) : up);
    const G = Math.round(head + up * unit);
    const deep = Math.max(small ? 230 : 250, down * unit + (small ? 150 : 74));
    const H = Math.round(reading ? G + deep : G + (small ? 120 : 110));
    box.style.setProperty("--g", `${G}px`);
    resetSvg(svg, w, H);
    const pattern = svgEl(svgEl(svg, "defs"), "pattern", {
      id: "ruled",
      width: 8,
      height: 4,
      patternUnits: "userSpaceOnUse",
    });
    svgEl(pattern, "path", { d: "M0 .8H8", stroke: "var(--ink)", "stroke-width": 1.4 });

    const quiet: Quiet[] = [[x0 - 40, H - 50, w, H - 30]];
    if (small) quiet.push([0, G + down * unit + 22, w, G + down * unit + 90]);
    else quiet.push([pad - 12, G + 30, pad + gutter - 66, G + (reading ? 190 : 130)]);
    drawRock(
      rock,
      w,
      G,
      H,
      reading
        ? columns.filter((c) => c.down > 0 && c.ago > 0).map((c) => shaftLight("r", c.x, G, c.w, c.down * unit))
        : [],
      quiet
    );

    const scale = niceStep(Math.max(up, down));
    const lines = svgEl(svg, "g");
    for (let v = scale; v <= up; v += scale) {
      svgEl(lines, "path", { d: `M${f1(x0)} ${f1(G - v * unit)}H${f1(x1)}`, stroke: "var(--line)" });
      if (!small) {
        svgEl(lines, "text", { x: x0 - 10, y: G - v * unit + 5, class: "axis sky", "text-anchor": "end" }, formatNumber(v));
      }
    }
    if (reading) {
      for (let v = scale; v <= down; v += scale) {
        svgEl(lines, "path", {
          d: `M${f1(x0)} ${f1(G + v * unit)}H${f1(x1)}`,
          stroke: "#5a4d38",
          "stroke-dasharray": "1 7",
        });
        if (!small) {
          svgEl(lines, "text", { x: x0 - 10, y: G + v * unit + 5, class: "axis", "text-anchor": "end" }, formatNumber(v));
        }
      }
    }

    for (const c of columns) {
      const unfinished = c.ago === 0;
      const g = svgEl(svg, "g", unfinished ? { "stroke-dasharray": "3 3" } : {});
      const bar = (n: number, from: number, fill: string) => {
        if (n <= 0) return;
        svgEl(g, "rect", {
          x: f1(c.x),
          y: f1(G - (from + n) * unit),
          width: f1(c.w),
          height: f1(n * unit),
          fill,
          stroke: "var(--ink)",
          "stroke-width": count > 60 ? 1 : 1.5,
        });
      };
      if (reading) {
        bar(c.point.lefts, c.point.skims, "var(--bg)");
        bar(c.point.skims, 0, "url(#ruled)");
      } else {
        bar(c.up, 0, "var(--bg)");
      }
      if (c.down > 0 && !unfinished) {
        drawShaft(svg, "r", c.x, G, c.w, c.down * unit, c.ago);
      } else if (c.down > 0) {
        svgEl(svg, "path", {
          d: shaftPath(c.x, G, c.w, c.down * unit, c.ago),
          fill: "#0c0a07",
          stroke: "var(--read)",
          "stroke-width": 1.5,
          "stroke-dasharray": "3 3",
        });
      }
    }
    drawTurf(svg, w, G, (x) => x < x0 - 8 || x > x1 + 4);

    // Dates sit in the rock, the first visits to new articles fly above the bars
    const every = Math.max(1, Math.ceil((small ? 64 : 78) / step));
    for (let i = count - 1; i >= 0; i -= every) {
      const mid = x0 + step * (i + 0.5);
      if (mid <= x0 + 18) continue;
      const newest = i === count - 1;
      const tight = newest && step / 2 + pad < 26;
      const label = newest ? (hourly ? "Now" : "Today") : hourly ? hourLabel(points[i]!.day) : formatDay(points[i]!.day);
      svgEl(svg, "text", { x: f1(tight ? x1 : mid), y: H - 30, class: "axis", "text-anchor": tight ? "end" : "middle" }, label);
    }

    const flags = launches.flatMap((launch) => {
      const c = columns.find((column) => column.point.day === launch.day);
      return c ? [{ c, name: launch.title ?? launch.path }] : [];
    });
    const flagged = new Set(flags.map((flag) => flag.c));
    const topOf = (c: Column) => G - c.up * unit - (flagged.has(c) ? 34 : 0);
    const taken: Array<[number, number, number]> = [];
    for (const { c, name } of flags) {
      const mid = c.x + c.w / 2;
      const y = G - c.up * unit;
      const again = Boolean(c.launch);
      c.launch = again ? `${c.launch}” and “${name}` : name;
      if (again) continue;
      let ty = Math.max(17, y - 22);
      let toLeft = false;
      if (!small) {
        const text = svgEl(svg, "text", { class: "pub" }, short(name, 42)) as SVGTextElement;
        const tw = text.getComputedTextLength() + 22;
        const fits = [false, true]
          .map((left) => {
            const l = left ? mid - tw : mid;
            const under = columns.filter((o) => o !== c && o.x + o.w > l && o.x < l + tw);
            const at = Math.max(17, Math.min(y - 22, ...under.map((o) => topOf(o) - 10)));
            const free =
              l >= x0 - 6 &&
              l + tw <= w - 8 &&
              !under.some((o) => topOf(o) < at + 4) &&
              !taken.some((t) => l < t[1] && l + tw > t[0] && Math.abs(at - t[2]) < 24);
            return { at, l, free, left };
          })
          .filter((fit) => fit.free)
          .sort((a, b) => b.at - a.at);
        const fit = fits[0];
        if (fit) {
          ty = fit.at;
          toLeft = fit.left;
          taken.push([fit.l, fit.l + tw, ty]);
          text.setAttribute("x", f1(mid + (toLeft ? -14 : 14)));
          text.setAttribute("y", f1(ty - 2));
          text.setAttribute("text-anchor", toLeft ? "end" : "start");
        } else {
          text.remove();
        }
      }
      svgEl(svg, "path", { d: `M${f1(mid)} ${f1(y - 3)}V${f1(ty - 10)}`, stroke: "var(--ink)", "stroke-width": 1.3 });
      svgEl(svg, "path", {
        d: `M${f1(mid)} ${f1(ty - 12)}l${toLeft ? -9 : 9} 4l${toLeft ? 9 : -9} 4Z`,
        fill: "var(--ink)",
      });
    }

    const top = svg.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.style.setProperty("--b", `${top + G + down * unit + 14}px`);
    drawn.current = { columns, x0, step, G, unit, top };
    mark(-1);
  });

  const at = (e: React.PointerEvent): number => {
    const chart = drawn.current;
    if (!chart || !svgRef.current) return -1;
    const left = svgRef.current.getBoundingClientRect().left;
    const i = Math.floor((e.clientX - left - chart.x0) / chart.step);
    return i >= 0 && i < chart.columns.length ? i : -1;
  };

  const big = (
    <div className={reading ? "big" : "big solo"}>
      <b>{reading ? `${pct(sum.reads, sum.articles)}%` : formatNumber(measure === "visitors" ? visitors : views)}</b>
      <span>
        {reading
          ? `${formatNumber(sum.reads)} of ${formatNumber(sum.articles)} article views were read`
          : measure === "visitors"
            ? "visitors, counted once a day"
            : "page views"}
      </span>
    </div>
  );

  return (
    <section className="band" ref={band} aria-label={title}>
      <div className="gutter up">
        {reading ? (
          (
            [
              ["l", sum.lefts, "left early"],
              ["s", sum.skims, "skimmed"],
            ] as const
          ).map(([kind, n, label]) => (
            <div key={kind} className="fig">
              <Swatch mark={kind} />
              <b>{pct(n, sum.articles)}%</b>
              <span>{label}</span>
            </div>
          ))
        ) : (
          big
        )}
      </div>
      <div className="stage">
        <canvas className="rock" ref={rockRef} aria-hidden="true" />
        <svg
          id="chart"
          ref={svgRef}
          tabIndex={0}
          role="img"
          aria-label={`${title}. ${reading ? "What was read is below the ground line, what was not read above it." : `Shows ${measure}.`} Use the left and right arrow keys to go through it.`}
          onPointerMove={(e) => {
            const i = at(e);
            if (i !== picked.current) mark(i);
          }}
          onPointerDown={(e) => mark(at(e))}
          onPointerLeave={() => mark(-1)}
          onBlur={() => mark(-1)}
          onKeyDown={(e) => {
            if (e.key === "Escape") mark(-1);
            const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!by) return;
            e.preventDefault();
            const last = points.length - 1;
            mark(picked.current < 0 ? last : Math.max(0, Math.min(last, picked.current + by)));
            if (sayRef.current) sayRef.current.textContent = tipRef.current?.innerText ?? "";
          }}
        />
      </div>
      <div className="gutter down">{reading && big}</div>
      <div className="seg small" id="measure" role="group" aria-label="Chart shows">
        {(
          [
            ["read", "Reading"],
            ["visitors", "Visitors"],
            ["views", "Views"],
          ] as const
        )
          .filter(([key]) => key !== "read" || canRead)
          .map(([key, label]) => (
            <button key={key} type="button" aria-pressed={key === measure} onClick={() => setMeasure(key)}>
              {label}
            </button>
          ))}
      </div>
      <div className="tip" ref={tipRef} hidden />
      <p className="sr" ref={sayRef} aria-live="polite" />
    </section>
  );
}
