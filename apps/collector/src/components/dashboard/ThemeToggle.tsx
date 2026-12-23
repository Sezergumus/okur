// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type ThemeMode = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("light");

  const apply = useCallback((next: ThemeMode) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("okur.theme", next);
    } catch {
      // Ignore storage errors in private sessions.
    }
    window.dispatchEvent(new CustomEvent("okur:theme-change", { detail: next }));
  }, []);

  useEffect(() => {
    const sync = () => {
      const current = document.documentElement.getAttribute("data-theme");
      setTheme(current === "dark" ? "dark" : "light");
    };
    sync();
    window.addEventListener("okur:theme-change", sync);
    return () => window.removeEventListener("okur:theme-change", sync);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "m") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      const current = document.documentElement.getAttribute("data-theme");
      apply(current === "dark" ? "light" : "dark");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [apply]);

  return (
    <div className="okur-theme-wrap">
      <div className="okur-theme-switch" role="group" aria-label="Theme">
        <button
          type="button"
          aria-pressed={theme === "light"}
          aria-label="Paper (light theme)"
          title="Paper light theme (Alt+M)"
          onClick={() => apply("light")}
        >
          <Sun size={14} aria-hidden="true" />
          <span>Paper</span>
        </button>
        <button
          type="button"
          aria-pressed={theme === "dark"}
          aria-label="Night (dark theme)"
          title="Night reading theme (Alt+M)"
          onClick={() => apply("dark")}
        >
          <Moon size={14} aria-hidden="true" />
          <span>Night</span>
        </button>
      </div>
      <div className="okur-theme-hint">
        <span>Switch mood</span>
        <kbd className="okur-kbd">Alt M</kbd>
      </div>
    </div>
  );
}
