// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import type { DayLinePerson } from "@/db/dashboard";
import { f1, resetSvg, svgEl } from "./art/engrave";
import { drawRock, drawShaft, drawTurf, glow } from "./art/ground";
import { isNarrow, pagePad, useDrawing } from "./art/use-drawing";
import { avatarUrl } from "./bits";

export interface DayLineEntry extends DayLinePerson {
  name: string;
  href: string;
}

interface Slot {
  people: DayLineEntry[];
  total: number;
}

/** One day of people, hour by hour: readers go below the ground, everybody else stays on it. */
export function DayLine({ people, hours }: { people: DayLineEntry[]; hours: number }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rockRef = useRef<HTMLCanvasElement>(null);

  useDrawing(box, (w) => {
    const svg = svgRef.current;
    const rock = rockRef.current;
    if (!svg || !rock) return;
    const small = isNarrow();
    const span = small ? 2 : 1;
    const count = Math.ceil(hours / span);
    const cap = small ? 4 : 5;
    const side = (below: boolean): Slot[] =>
      Array.from({ length: count }, (_, i) => {
        const here = people.filter(
          (p) => (p.read && !p.live) === below && Math.floor(p.hour / span) === i
        );
        const perHour = new Map(here.map((p) => [p.hour, p.total]));
        return { people: here, total: Array.from(perHour.values()).reduce((a, b) => a + b, 0) };
      });
    const up = side(false);
    const down = side(true);

    const pad = pagePad();
    const step = (w - 2 * pad) / count;
    const r = Math.min(25, step * 0.44);
    const cell = r * 2 + 5;
    const tall = (slots: Slot[]) => Math.min(cap, Math.max(...slots.map((s) => s.total)));
    const G = Math.round(34 + tall(up) * cell);
    const H = Math.round(G + Math.max(70, tall(down) * cell + 36) + 66);
    const pits = down.flatMap((slot, i) =>
      slot.total > 0
        ? [{ i, x: pad + step * i + (step - r * 2 - 8) / 2, w: r * 2 + 8, h: Math.min(cap, slot.total) * cell + 12 }]
        : []
    );
    resetSvg(svg, w, H);
    drawRock(rock, w, G, H, pits.map((p) => glow(p.x, p.w, G, G + p.h, 0.6, 34)), [[0, H - 52, w, H - 30]]);
    for (const p of pits) drawShaft(svg, "p", p.x, G, p.w, p.h, p.i + 2);
    const clip = svgEl(svgEl(svg, "defs"), "clipPath", { id: "round", clipPathUnits: "objectBoundingBox" });
    svgEl(clip, "circle", { cx: 0.5, cy: 0.5, r: 0.5 });
    drawTurf(svg, w, G, (x) => !pits.some((p) => x > p.x - 4 && x < p.x + p.w + 4));

    const put = (slot: Slot, i: number, below: boolean) => {
      const cx = pad + step * (i + 0.5);
      for (let j = 0; j < Math.min(cap, slot.total); j += 1) {
        const cy = below ? G + r + 5 + j * cell : G - r - 1 - j * cell;
        if (slot.total > cap && j === cap - 1) {
          svgEl(
            svg,
            "text",
            { x: f1(cx), y: f1(cy + 5), "text-anchor": "middle", class: below ? "more-n" : "more-n sky" },
            `+${slot.total - cap + 1}`
          );
          return;
        }
        const person = slot.people[j];
        if (!person) return;
        const a = svgEl(svg, "a", { href: person.href, tabindex: -1, class: "dot-face" });
        a.addEventListener("click", (event) => {
          const e = event as MouseEvent;
          if (e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          router.push(person.href);
        });
        svgEl(a, "title", {}, `${person.name}${person.live ? ", here now" : person.read ? ", read something to the end" : ""}`);
        svgEl(a, "circle", {
          cx: f1(cx),
          cy: f1(cy),
          r: f1(r),
          fill: person.read ? "var(--read)" : "var(--paper)",
          stroke: "#14110d",
          "stroke-width": 1.5,
        });
        svgEl(a, "image", {
          href: avatarUrl(person.hash),
          x: f1(cx - r),
          y: f1(cy - r),
          width: f1(r * 2),
          height: f1(r * 2),
          "clip-path": "url(#round)",
        });
        if (person.live) svgEl(a, "circle", { cx: f1(cx), cy: f1(cy), r: f1(r + 3), class: "here" });
      }
    };
    up.forEach((slot, i) => put(slot, i, false));
    down.forEach((slot, i) => put(slot, i, true));
    for (let i = 0; i < count; i += count > 12 ? (small ? 3 : 2) : 1) {
      svgEl(
        svg,
        "text",
        { x: f1(pad + step * (i + 0.5)), y: H - 34, "text-anchor": "middle", class: "axis" },
        `${String(i * span).padStart(2, "0")}:00`
      );
    }
  });

  return (
    <div className="band" ref={box}>
      <div className="stage">
        <canvas className="rock" ref={rockRef} aria-hidden="true" />
        <svg ref={svgRef} aria-hidden="true" />
      </div>
    </div>
  );
}
