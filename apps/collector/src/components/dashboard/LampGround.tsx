// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef } from "react";
import { resetSvg, svgEl } from "./art/engrave";
import { drawRock, drawShaft, drawTurf, shaftLight, type Lamp } from "./art/ground";
import { pagePad, useDrawing } from "./art/use-drawing";

interface LampGroundProps {
  lamp: Lamp;
  /** Written in the rock beside the shaft. */
  title?: string;
  text?: string;
  /** The shaft starts under this element, for the sign-in page. */
  under?: string;
}

/** The ground before anybody dug: one shaft and one lantern. */
export function LampGround({ lamp, title, text, under }: LampGroundProps) {
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rockRef = useRef<HTMLCanvasElement>(null);

  useDrawing(box, (w) => {
    const svg = svgRef.current;
    const rock = rockRef.current;
    if (!svg || !rock) return;
    const small = w < 700;
    const G = 30;
    const H = under ? Math.max(300, Math.round(window.innerHeight * 0.44) + 40) : 390;
    const shaftW = under ? 112 : small ? 84 : 116;
    const shaftH = under ? H - 110 : 280;
    const anchor = under ? document.querySelector(under) : null;
    const x = anchor ? anchor.getBoundingClientRect().left : pagePad() + (small ? 0 : 20);
    const tx = x + shaftW + (small ? 22 : 34);
    resetSvg(svg, w, H);
    drawRock(rock, w, G, H, [shaftLight("lit", x, G, shaftW, shaftH, lamp)], title ? [[tx - 10, 120, tx + 330, 190]] : []);
    drawShaft(svg, "lit", x, G, shaftW, shaftH, 9, { lamp, open: lamp === "off" });
    drawTurf(svg, w, G, (at) => at < x - 5 || at > x + shaftW + 5);
    if (title) svgEl(svg, "text", { x: tx, y: 148, class: small ? "depth small" : "depth" }, title);
    if (text) svgEl(svg, "text", { x: tx, y: 176, class: "axis" }, text);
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
