// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useRef } from "react";
import { lanternUrl } from "./art/lantern";
import { drawSky } from "./art/sky";
import { pagePad, useIsomorphicLayoutEffect } from "./art/use-drawing";

const opened = new Set<string>();

/**
 * The sky behind the top of a page. Every page renders its own, so it is drawn
 * around the words that are really there. Shafts are dug the first time a page
 * opens; after that everything answers at once.
 */
export function Sky({ page, tall = false }: { page: string; tall?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const draw = () => {
    if (ref.current) drawSky(ref.current, pagePad(), tall);
  };
  const latest = useRef(draw);

  useIsomorphicLayoutEffect(() => {
    latest.current = draw;
    draw();
  });

  useIsomorphicLayoutEffect(() => {
    if (opened.has(page)) return;
    opened.add(page);
    document.body.classList.add("dig");
    window.setTimeout(() => document.body.classList.remove("dig"), 700);
  }, [page]);

  useEffect(() => {
    const redraw = () => latest.current();
    const observer = new ResizeObserver(redraw);
    observer.observe(document.body);
    void document.fonts.ready.then(redraw);
    // Have the lantern ready before the first page that hangs it
    const idle = window.setTimeout(() => lanternUrl(true), 400);
    return () => {
      observer.disconnect();
      window.clearTimeout(idle);
    };
  }, []);

  return <svg id="sky" ref={ref} aria-hidden="true" />;
}
