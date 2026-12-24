// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useRef } from "react";

/** Shows the data-tip text of whatever the pointer or the keyboard rests on. One per page. */
export function Hint() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = ref.current!;
    let timer = 0;
    let on: Element | null = null;

    const hide = () => {
      window.clearTimeout(timer);
      on = null;
      tip.hidden = true;
    };
    const show = (target: EventTarget | null, wait: number) => {
      const el = target instanceof Element ? target.closest("[data-tip]") : null;
      if (el === on) return;
      hide();
      if (!el) return;
      on = el;
      timer = window.setTimeout(() => {
        if (!el.isConnected) return hide();
        tip.textContent = el.getAttribute("data-tip");
        tip.hidden = false;
        const at = el.getBoundingClientRect();
        const { offsetWidth: w, offsetHeight: h } = tip;
        const x = Math.min(Math.max(8, at.left + at.width / 2 - w / 2), document.documentElement.clientWidth - w - 8);
        tip.style.left = `${x}px`;
        tip.style.top = `${at.top - h - 8 > 0 ? at.top - h - 8 : at.bottom + 8}px`;
      }, wait);
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "touch") show(e.target, 350);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(":focus-visible")) show(e.target, 0);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("pointerover", onOver);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);

  // The same text is part of the page for screen readers, so this copy stays silent
  return <div className="tip hint" ref={ref} aria-hidden="true" hidden />;
}
