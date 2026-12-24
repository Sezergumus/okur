// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect } from "react";

type Theme = "light" | "dark";
const KEY = "okur.theme";

export function setTheme(next: Theme, keep = true): void {
  document.documentElement.setAttribute("data-theme", next);
  if (!keep) return;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private windows may refuse storage; the choice then lasts for this page.
  }
}

export function flipTheme(): void {
  setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
}

export function ThemeButton({ className }: { className?: string }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyM" || !event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      flipTheme();
    };
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      try {
        if (localStorage.getItem(KEY)) return;
      } catch {
        // No stored choice to respect.
      }
      setTheme(system.matches ? "dark" : "light", false);
    };
    window.addEventListener("keydown", onKeyDown);
    system.addEventListener("change", onSystem);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      system.removeEventListener("change", onSystem);
    };
  }, []);

  // Both words are in the page and CSS shows the right one, so the server never has to guess.
  return (
    <button type="button" id="theme" className={className} onClick={flipTheme} aria-keyshortcuts="Alt+M" data-tip="Alt M">
      <span className="to-night">
        <span className="sr">Switch to </span>Night
      </span>
      <span className="to-day">
        <span className="sr">Switch to </span>Day
      </span>
    </button>
  );
}
