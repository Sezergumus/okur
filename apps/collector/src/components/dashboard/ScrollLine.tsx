// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useRef } from "react";

const MIN_THUMB = 48;

/**
 * The page's scrollbar, drawn over the page so that the ground runs from edge to edge.
 * The browser still does the scrolling; this only shows the position and can be dragged.
 * Touch screens keep their own bar (see .scroll-line in globals.css).
 */
export function ScrollLine() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const thumb = ref.current!;
    const page = document.documentElement;
    let frame = 0;
    let grabbed: { y: number; from: number } | null = null;

    const measure = () => {
      const view = window.innerHeight;
      const all = page.scrollHeight;
      const size = Math.max(MIN_THUMB, (view * view) / all);
      return { size, travel: view - size, far: all - view };
    };
    const draw = () => {
      frame = 0;
      const { size, travel, far } = measure();
      thumb.hidden = far <= 1;
      if (thumb.hidden) return;
      const at = Math.min(1, Math.max(0, window.scrollY / far));
      thumb.style.height = `${size}px`;
      thumb.style.transform = `translateY(${at * travel}px)`;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      grabbed = { y: e.clientY, from: window.scrollY };
      thumb.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!grabbed) return;
      const { travel, far } = measure();
      if (travel > 0) {
        window.scrollTo({ top: grabbed.from + ((e.clientY - grabbed.y) / travel) * far, behavior: "instant" });
      }
    };
    const onUp = () => {
      grabbed = null;
    };

    const sizes = new ResizeObserver(queue);
    sizes.observe(document.body);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    thumb.addEventListener("pointerdown", onDown);
    thumb.addEventListener("pointermove", onMove);
    thumb.addEventListener("lostpointercapture", onUp);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      thumb.removeEventListener("pointerdown", onDown);
      thumb.removeEventListener("pointermove", onMove);
      thumb.removeEventListener("lostpointercapture", onUp);
    };
  }, []);

  return <div className="scroll-line" ref={ref} aria-hidden="true" hidden />;
}
