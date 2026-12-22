// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type ThemeMode = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    const sync = () => {
      const current = document.documentElement.getAttribute("data-theme");
      setTheme(current === "dark" ? "dark" : "light");
    };
    sync();
    window.addEventListener("okur:theme-change", sync);
    return () => window.removeEventListener("okur:theme-change", sync);
  }, []);

  const apply = (next: ThemeMode) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("okur.theme", next);
    } catch {
      // Ignore storage errors in private sessions.
    }
  };

  return (
    <div className="okur-theme-switch" role="group" aria-label="Theme">
      <button type="button" aria-pressed={theme === "light"} onClick={() => apply("light")}>
        <Sun size={14} aria-hidden="true" />
        <span>Paper</span>
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => apply("dark")}>
        <Moon size={14} aria-hidden="true" />
        <span>Night</span>
      </button>
    </div>
  );
}
