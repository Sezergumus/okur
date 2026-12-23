// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import {
  BookOpen,
  Calendar,
  Download,
  FileText,
  Filter,
  Globe,
  LayoutGrid,
  Moon,
  Search,
  Sun,
  Users,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CommandPalettePageItem, DashboardSite } from "@/db/dashboard";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  sub?: string;
  keywords?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({ sites }: { sites: DashboardSite[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pagesCache, setPagesCache] = useState<Record<string, CommandPalettePageItem[]>>({});
  const [loadingPages, setLoadingPages] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const siteId = params.get("site") ?? sites[0]?.id ?? "";
  const days = params.get("days") ?? "30";

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    const prev = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prev && prev.isConnected) {
      queueMicrotask(() => prev.focus());
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (open) {
          close();
        } else {
          previousFocusRef.current = document.activeElement as HTMLElement | null;
          setOpen(true);
        }
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
      }
    };

    const onOpenEvent = () => {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("okur:open-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("okur:open-palette", onOpenEvent);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    queueMicrotask(() => inputRef.current?.focus());

    if (siteId && !pagesCache[siteId]) {
      let cancelled = false;
      setLoadingPages(true);
      void fetch(`/api/dashboard/search?site=${encodeURIComponent(siteId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((payload: { pages?: CommandPalettePageItem[] } | null) => {
          if (!cancelled && payload?.pages) {
            setPagesCache((prev) => ({ ...prev, [siteId]: payload.pages ?? [] }));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingPages(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [open, siteId, pagesCache]);

  const updateParams = useCallback(
    (targetPath: string, updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      if (siteId) next.set("site", siteId);
      for (const [k, v] of Object.entries(updates)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.push(qs ? `${targetPath}?${qs}` : targetPath);
      close();
    },
    [params, siteId, router, close]
  );

  const applyTheme = useCallback(
    (mode: "light" | "dark") => {
      document.documentElement.setAttribute("data-theme", mode);
      window.dispatchEvent(new CustomEvent("okur:theme-change", { detail: mode }));
      try {
        localStorage.setItem("okur.theme", mode);
      } catch {
        // Ignore storage errors.
      }
      close();
    },
    [close]
  );

  const exportKind = pathname.startsWith("/dashboard/articles")
    ? "articles"
    : pathname.startsWith("/dashboard/visitors")
      ? "visitors"
      : "overview";

  const triggerExport = useCallback(
    (format: "csv" | "json") => {
      const next = new URLSearchParams(params.toString());
      if (siteId) next.set("site", siteId);
      next.set("kind", exportKind);
      next.set("format", format);
      window.location.assign(`/api/dashboard/export?${next.toString()}`);
      close();
    },
    [params, siteId, exportKind, close]
  );

  const activeSite = sites.find((s) => s.id === siteId) ?? sites[0];

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: "nav-overview",
        group: "Navigation",
        label: "Go to Overview",
        sub: "/dashboard",
        keywords: "home dashboard traffic kpi",
        icon: <LayoutGrid size={15} aria-hidden="true" />,
        run: () => updateParams("/dashboard", {}),
      },
      {
        id: "nav-articles",
        group: "Navigation",
        label: "Go to Articles",
        sub: "/dashboard/articles",
        keywords: "posts blog reading ledger",
        icon: <BookOpen size={15} aria-hidden="true" />,
        run: () => updateParams("/dashboard/articles", {}),
      },
      {
        id: "nav-visitors",
        group: "Navigation",
        label: "Go to Visitors",
        sub: "/dashboard/visitors",
        keywords: "readers sessions people",
        icon: <Users size={15} aria-hidden="true" />,
        run: () => updateParams("/dashboard/visitors", {}),
      },
      {
        id: "nav-sites",
        group: "Navigation",
        label: "Go to Sites & setup",
        sub: "/dashboard/sites",
        keywords: "sites domains snippet install verify notrack config",
        icon: <Globe size={15} aria-hidden="true" />,
        run: () => updateParams("/dashboard/sites", {}),
      },
      {
        id: "days-1",
        group: "Time window",
        label: "Window: Last 24 hours (Today)",
        sub: "Hourly buckets",
        keywords: "24h today live 1d",
        icon: <Calendar size={15} aria-hidden="true" />,
        run: () => updateParams(pathname, { days: "1" }),
      },
      {
        id: "days-7",
        group: "Time window",
        label: "Window: Last 7 days",
        keywords: "7d week",
        icon: <Calendar size={15} aria-hidden="true" />,
        run: () => updateParams(pathname, { days: "7" }),
      },
      {
        id: "days-30",
        group: "Time window",
        label: "Window: Last 30 days",
        keywords: "30d month",
        icon: <Calendar size={15} aria-hidden="true" />,
        run: () => updateParams(pathname, { days: "30" }),
      },
      {
        id: "days-90",
        group: "Time window",
        label: "Window: Last 90 days",
        keywords: "90d quarter",
        icon: <Calendar size={15} aria-hidden="true" />,
        run: () => updateParams(pathname, { days: "90" }),
      },
      ...(activeSite && activeSite.config.sections.length > 0
        ? [
            {
              id: "sec-all",
              group: "Site section",
              label: "Section: All pages",
              keywords: "filter reset all",
              icon: <Filter size={15} aria-hidden="true" />,
              run: () => updateParams("/dashboard", { section: null }),
            },
            ...activeSite.config.sections.map((sec) => ({
              id: `sec-${sec.id}`,
              group: "Site section",
              label: `Section: ${sec.label} (${sec.prefix})`,
              keywords: `filter ${sec.id} ${sec.label} ${sec.prefix}`,
              icon: <Filter size={15} aria-hidden="true" />,
              run: () => updateParams("/dashboard", { section: sec.id }),
            })),
            {
              id: "sec-other",
              group: "Site section",
              label: "Section: Other pages",
              keywords: "filter other uncategorized root",
              icon: <Filter size={15} aria-hidden="true" />,
              run: () => updateParams("/dashboard", { section: "other" }),
            },
          ]
        : []),
      {
        id: "theme-light",
        group: "Appearance",
        label: "Theme: Paper & Ink (Light)",
        keywords: "light mode paper day",
        icon: <Sun size={15} aria-hidden="true" />,
        run: () => applyTheme("light"),
      },
      {
        id: "theme-dark",
        group: "Appearance",
        label: "Theme: Night Reading (Dark)",
        keywords: "dark mode night tunnel",
        icon: <Moon size={15} aria-hidden="true" />,
        run: () => applyTheme("dark"),
      },
      {
        id: "export-csv",
        group: "Export",
        label: `Export ${exportKind} as CSV`,
        sub: ".csv download",
        keywords: "download csv spreadsheet archive",
        icon: <Download size={15} aria-hidden="true" />,
        run: () => triggerExport("csv"),
      },
      {
        id: "export-json",
        group: "Export",
        label: `Export ${exportKind} as JSON`,
        sub: ".json download",
        keywords: "download json archive raw",
        icon: <Download size={15} aria-hidden="true" />,
        run: () => triggerExport("json"),
      },
    ];

    if (sites.length > 1) {
      for (const s of sites) {
        items.push({
          id: `site-${s.id}`,
          group: "Sites",
          label: `Switch site: ${s.domains[0] ?? s.name}`,
          sub: s.id,
          keywords: `site ${s.id} ${s.name}`,
          icon: <Globe size={15} aria-hidden="true" />,
          run: () => {
            router.push(`/dashboard?site=${encodeURIComponent(s.id)}&days=${encodeURIComponent(days)}`);
            close();
          },
        });
      }
    }

    const trackedPages = pagesCache[siteId] ?? [];
    for (const pg of trackedPages) {
      items.push({
        id: `page-${pg.path}`,
        group: pg.isArticle ? "Tracked articles" : "Tracked pages",
        label: pg.title || pg.path,
        sub: pg.title ? `${pg.path} · ${pg.views} views` : `${pg.views} views`,
        keywords: `${pg.path} ${pg.title ?? ""}`,
        icon: pg.isArticle ? (
          <BookOpen size={15} aria-hidden="true" />
        ) : (
          <FileText size={15} aria-hidden="true" />
        ),
        run: () => {
          router.push(
            `/dashboard/article?site=${encodeURIComponent(siteId)}&path=${encodeURIComponent(pg.path)}&days=${encodeURIComponent(days)}`
          );
          close();
        },
      });
    }

    return items;
  }, [activeSite, sites, pagesCache, siteId, days, pathname, exportKind, updateParams, applyTheme, triggerExport, router, close]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    const tokens = q.split(/\s+/);
    return allItems.filter((item) => {
      const hay = `${item.label} ${item.sub ?? ""} ${item.group} ${item.keywords ?? ""}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('[data-cmdk-active="true"]');
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  if (!open) return null;

  const grouped: Array<{ group: string; entries: Array<{ item: CommandItem; flatIdx: number }> }> = [];
  filtered.forEach((item, flatIdx) => {
    const last = grouped[grouped.length - 1];
    if (last && last.group === item.group) {
      last.entries.push({ item, flatIdx });
    } else {
      grouped.push({ group: item.group, entries: [{ item, flatIdx }] });
    }
  });

  const activeItem = filtered[activeIndex];
  const activeOptionId = activeItem ? `okur-cmdk-opt-${activeIndex}` : undefined;

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="okur-cmdk-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="okur-cmdk-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={handleDialogKeyDown}
      >
        <div className="okur-cmdk-input-row">
          <Search size={16} className="okur-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="okur-cmdk-listbox"
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            aria-label="Search commands and articles"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to article, filter window, switch theme, or export…"
            className="okur-cmdk-input"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) {
                e.preventDefault();
                if (filtered.length > 0) {
                  setActiveIndex((i) => (i + 1) % filtered.length);
                }
              } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) {
                e.preventDefault();
                if (filtered.length > 0) {
                  setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
                }
              } else if (e.key === "Enter") {
                e.preventDefault();
                filtered[activeIndex]?.run();
              }
            }}
          />
          <kbd className="okur-kbd">Esc</kbd>
        </div>

        <div id="okur-cmdk-listbox" ref={listRef} className="okur-cmdk-list" role="listbox">
          {grouped.length === 0 ? (
            <p className="okur-cmdk-empty" role="status">
              {loadingPages ? "Loading tracked articles…" : "No matching articles or commands."}
            </p>
          ) : (
            grouped.map((g) => (
              <div key={g.group} className="okur-cmdk-group" role="group" aria-label={g.group}>
                <div className="okur-cmdk-group-label" aria-hidden="true">
                  {g.group}
                </div>
                {g.entries.map(({ item, flatIdx }) => {
                  const isActive = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      id={`okur-cmdk-opt-${flatIdx}`}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={isActive}
                      data-cmdk-active={isActive ? "true" : undefined}
                      className="okur-cmdk-item"
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => item.run()}
                    >
                      <span className="okur-cmdk-item-icon">{item.icon}</span>
                      <span className="okur-cmdk-item-label">{item.label}</span>
                      {item.sub && <span className="okur-cmdk-item-sub">{item.sub}</span>}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
