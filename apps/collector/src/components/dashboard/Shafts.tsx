// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef } from "react";
import { f1, resetSvg, svgEl } from "./art/engrave";
import { drawRock, drawShaft, drawTurf, shaftLight, type ShaftKind } from "./art/ground";
import { isNarrow, pagePad, useDrawing } from "./art/use-drawing";
import { QuickLink } from "./QuickLink";

export interface ShaftItem {
  title: string;
  /** Small line above and below the title. */
  above?: string;
  below?: string;
  href?: string;
  kind: ShaftKind;
  /** The lantern hangs here. */
  lamp?: boolean;
  /** 0 to 1 of the full depth and of the full width. */
  depth: number;
  width: number;
  /** The figure under the shaft, and a word below it. */
  figure: string;
  foot?: string;
  open?: boolean;
}

export type ShaftEntry = ShaftItem | { gap: string };

interface ShaftsProps {
  items: ShaftEntry[];
  /** Pixels of the deepest shaft. */
  deep: number;
  foot?: number;
  /** Widest a column may get, for rows with few shafts. */
  columnWidth?: number;
  selected?: number;
  onSelect?: (index: number) => void;
}

/** A row of shafts under their headings. On narrow screens it becomes a list of bars. */
export function Shafts({ items, deep, foot = 92, columnWidth = 1e4, selected, onSelect }: ShaftsProps) {
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rockRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useDrawing(box, (w) => {
    const svg = svgRef.current;
    const rock = rockRef.current;
    const list = listRef.current;
    if (!box.current || !svg || !rock || !list) return;
    const G = 14;
    const H = G + deep + foot;
    box.current.classList.remove("stack");
    const pad = pagePad();
    const step = Math.min(columnWidth, (w - 2 * pad) / items.length);
    const stacked = isNarrow() || step < 118;
    box.current.classList.toggle("stack", stacked);
    list.style.gridTemplateColumns = stacked ? "" : `repeat(${items.length},${f1(step)}px)`;
    if (stacked) return;

    resetSvg(svg, w, H);
    const pits = items.flatMap((item, i) => {
      if ("gap" in item) return [];
      const wide = Math.min(150, step * 0.62) * Math.max(0.2, item.width);
      return [{ item, i, w: wide, x: pad + step * (i + 0.5) - wide / 2, h: Math.max(10, item.depth * deep) }];
    });
    drawRock(
      rock,
      w,
      G,
      H,
      pits.map((p) => shaftLight(p.item.lamp ? "lit" : p.item.kind, p.x, G, p.w, p.h, p.item.lamp ? "on" : undefined)),
      pits.map((p) => [p.x + p.w / 2 - 34, G + p.h + 16, p.x + p.w / 2 + 34, G + p.h + (p.item.foot ? 54 : 32)])
    );
    for (const p of pits) {
      const mid = f1(p.x + p.w / 2);
      drawShaft(svg, p.item.lamp ? "lit" : p.item.kind, p.x, G, p.w, p.h, p.i + 3, {
        selected: p.i === selected,
        open: p.item.open,
        lamp: p.item.lamp ? "on" : undefined,
      });
      const mark = svgEl(svg, "g", { class: "mark" });
      svgEl(mark, "text", { x: mid, y: f1(G + p.h + 34), "text-anchor": "middle", class: "depth" }, p.item.figure);
      if (p.item.foot) {
        svgEl(mark, "text", { x: mid, y: f1(G + p.h + 55), "text-anchor": "middle", class: "axis" }, p.item.foot);
      }
    }
    drawTurf(svg, w, G, (x) => !pits.some((p) => x > p.x - 5 && x < p.x + p.w + 5));
  });

  return (
    <div className="band shafts" ref={box}>
      <ol ref={listRef} style={{ gridTemplateColumns: `repeat(${items.length},minmax(0,1fr))` }}>
        {items.map((item, i) => {
          if ("gap" in item) {
            return (
              <li key={i} className="gap">
                <p>{item.gap}</p>
              </li>
            );
          }
          const body = (
            <>
              {item.above && <small className="at">{item.above}</small>}
              <span className="t">{item.title}</span>
              {item.below && <small>{item.below}</small>}
              <span
                className={`pit k-${item.lamp ? "lamp" : item.kind}`}
                style={{ "--d": `${Math.max(2, item.depth * 100)}%` } as React.CSSProperties}
              >
                <i />
                {item.figure}
              </span>
            </>
          );
          return (
            <li key={i}>
              {onSelect ? (
                <button type="button" className="hd" aria-pressed={i === selected} onClick={() => onSelect(i)}>
                  {body}
                </button>
              ) : item.href ? (
                <QuickLink className="hd" href={item.href}>
                  {body}
                </QuickLink>
              ) : (
                <div className="hd">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="stage">
        <canvas className="rock" ref={rockRef} aria-hidden="true" />
        <svg ref={svgRef} aria-hidden="true" />
      </div>
    </div>
  );
}
