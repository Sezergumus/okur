// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef } from "react";
import { f1, resetSvg, svgEl } from "./art/engrave";
import { drawRock, drawShaft, drawTurf, dugPath, glow, wallStrokes } from "./art/ground";
import { isNarrow, pagePad, useDrawing } from "./art/use-drawing";
import { avatarUrl, Face } from "./bits";
import { QuickLink } from "./QuickLink";

export interface ReaderCard {
  hash: string;
  name: string;
  href: string;
  outcome: "read" | "skim" | "left_early";
  did: string;
  title: string;
  stayed: string;
  engagedMs: number;
  from: string;
}

/** The latest visitors in rooms they dug themselves. The longer they stayed, the deeper the room. */
export function Readers({ readers }: { readers: ReaderCard[] }) {
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rockRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useDrawing(box, (w) => {
    const svg = svgRef.current;
    const rock = rockRef.current;
    const list = listRef.current;
    if (!box.current || !svg || !rock || !list) return;
    const stacked = isNarrow();
    box.current.classList.toggle("stack", stacked);
    list.style.cssText = "";
    if (stacked) return;

    const shown = readers.slice(0, w > 1100 ? 6 : 4);
    Array.from(list.children).forEach((item, i) => {
      (item as HTMLElement).hidden = i >= shown.length;
    });
    const pad = pagePad();
    // Few readers keep the room size they would have in a full row
    const slots = Math.max(shown.length, w > 1100 ? 6 : 4);
    const step = (w - 2 * pad + 28) / slots;
    const size = Math.min(164, step - 34);
    const G = 26;
    const longest = Math.max(1, ...shown.map((r) => r.engagedMs));
    const top = (r: ReaderCard) => G + 30 + 64 * Math.sqrt(r.engagedMs / longest);
    const base = G + 94 + size + 20;
    list.style.top = `${base}px`;
    list.style.gridTemplateColumns = `repeat(${slots},minmax(0,1fr))`;
    const H = base + list.offsetHeight + 56;
    resetSvg(svg, w, H);
    drawRock(
      rock,
      w,
      G,
      H,
      shown.map((r, i) =>
        glow(pad + step * i, size, top(r), top(r) + size, r.outcome === "read" ? 0.8 : 0.22, 58)
      ),
      [[pad - 20, base - 6, pad + step * shown.length, H]]
    );
    const defs = svgEl(svg, "defs");
    const rule = svgEl(defs, "pattern", { id: "roomRule", width: 8, height: 6, patternUnits: "userSpaceOnUse" });
    svgEl(rule, "path", { d: "M0 1H8", stroke: "#8b7a5c", "stroke-width": 1.1 });

    shown.forEach((r, i) => {
      const x = pad + step * i;
      const y = top(r);
      const seed = (Number.parseInt(r.hash.slice(0, 4), 16) || 0) % 97;
      const d = dugPath(x, y, size, size, seed + 3, 0.45);
      const id = `room${i}`;
      const clip = `url(#${id})`;
      drawShaft(svg, "lit", x + size / 2 - 15, G, 30, y - G + 22, i + 40);
      svgEl(svgEl(defs, "clipPath", { id }), "path", { d });
      const g = svgEl(svg, "g", {
        class: `room ${r.outcome === "read" ? "r" : r.outcome === "skim" ? "s" : "l"}`,
      });
      svgEl(g, "path", { d, class: "rim" });
      svgEl(g, "path", { d, class: "fill" });
      if (r.outcome === "skim") {
        svgEl(g, "rect", {
          x: f1(x - 9),
          y: f1(y - 9),
          width: f1(size + 18),
          height: f1(size + 18),
          fill: "url(#roomRule)",
          "clip-path": clip,
        });
      }
      if (r.outcome === "read") {
        svgEl(g, "path", {
          d: wallStrokes(x, y, size, size, 1, 6, (_v, k) => size * 0.2 * (1 + 0.3 * Math.sin(k * 2.1)), () => 1.9),
          fill: "#cf9a26",
          "clip-path": clip,
        });
      }
      svgEl(g, "image", {
        href: avatarUrl(r.hash),
        x: f1(x + size * 0.05),
        y: f1(y + size * 0.1),
        width: f1(size * 0.9),
        height: f1(size * 0.9),
        "clip-path": clip,
      });
      // The name below is the real link. The room is a larger target for the same page.
      g.addEventListener("click", () => list.children[i]?.querySelector("a")?.click());
    });
    drawTurf(svg, w, G, (x) => !shown.some((_r, i) => Math.abs(x - pad - step * i - size / 2) < 19));
  });

  return (
    <div className="band den" ref={box}>
      <div className="stage">
        <canvas className="rock" ref={rockRef} aria-hidden="true" />
        <svg id="den" ref={svgRef} aria-hidden="true" />
      </div>
      <ol ref={listRef}>
        {readers.map((r) => (
          <li key={r.hash}>
            <Face hash={r.hash} read={r.outcome === "read"} />
            <QuickLink className="who" href={r.href}>
              {r.name}
            </QuickLink>
            <p>
              <b>{r.did}</b> “{r.title}” {r.outcome === "left_early" ? "after" : "in"} {r.stayed}
            </p>
            <p>{r.from}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
