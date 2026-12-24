// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect } from "react";

/** J and K walk through the rows of a list. Enter opens the one in focus, because every row is a link. */
export function RowKeys({ rows }: { rows: string }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const by = e.key.toLowerCase() === "j" ? 1 : e.key.toLowerCase() === "k" ? -1 : 0;
      if (!by || document.querySelector("dialog[open]")) return;
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea,select")) return;
      const links = Array.from(document.querySelectorAll<HTMLElement>(rows));
      if (links.length === 0) return;
      e.preventDefault();
      const at = links.indexOf(document.activeElement as HTMLElement);
      links[at < 0 ? 0 : Math.max(0, Math.min(links.length - 1, at + by))]?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rows]);
  return null;
}
