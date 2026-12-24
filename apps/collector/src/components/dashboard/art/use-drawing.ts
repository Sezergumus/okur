// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Side margin of the page in pixels, read from the ruler in the root layout. */
export function pagePad(): number {
  const ruler = document.getElementById("ruler");
  return ruler ? Number.parseFloat(getComputedStyle(ruler).paddingLeft) || 0 : 0;
}

export const isNarrow = (): boolean => window.matchMedia("(max-width:700px)").matches;

/** False while the page has no usable width yet, for example in a hidden or collapsed window. */
const hasRoom = (width: number): boolean =>
  width > 0 && document.body.clientWidth > 2 * pagePad() + 120;

/**
 * Runs `draw` before the browser paints: after every render, and again when the
 * host changes width or the web fonts arrive. Drawings are plain DOM, so hover
 * and focus never go through React.
 */
export function useDrawing(host: RefObject<HTMLElement | null>, draw: (width: number) => void): void {
  const latest = useRef(draw);

  useIsomorphicLayoutEffect(() => {
    latest.current = draw;
    const width = host.current?.clientWidth;
    if (width && hasRoom(width)) draw(width);
  });

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let last = node.clientWidth;
    let gone = false;
    const observer = new ResizeObserver(() => {
      const width = node.clientWidth;
      if (width !== last && hasRoom(width)) {
        last = width;
        latest.current(width);
      }
    });
    observer.observe(node);
    void document.fonts.ready.then(() => {
      if (!gone && hasRoom(node.clientWidth)) latest.current(node.clientWidth);
    });
    return () => {
      gone = true;
      observer.disconnect();
    };
  }, [host]);
}
