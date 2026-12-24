// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CommandPalettePageItem, DashboardSite } from "@/db/dashboard";
import type { DashboardMode } from "@/lib/dashboard-guard";
import { formatDay, WINDOW_LABELS } from "@/lib/format";
import { flipTheme } from "./ThemeButton";
import { signOut } from "./TopBar";

interface Item {
  id: string;
  group: string;
  label: string;
  note?: string;
  words?: string;
  run: () => void;
}

interface SearchPayload {
  pages: CommandPalettePageItem[];
  visitors: Array<{ hash: string; name: string; code: string; lastTs: string }>;
}

const EXPORTABLE: Record<string, string> = {
  "/dashboard": "overview",
  "/dashboard/articles": "articles",
  "/dashboard/visitors": "visitors",
};

export function CommandPalette({ sites, mode }: { sites: DashboardSite[]; mode: DashboardMode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const hits = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [known, setKnown] = useState<Record<string, SearchPayload>>({});
  const asked = useRef(new Set<string>());

  const site = sites.find((s) => s.id === params.get("site")) ?? sites[0];
  const siteId = site?.id ?? "";
  const days = params.get("days") ?? "30";

  const load = useCallback(() => {
    if (!siteId || asked.current.has(siteId)) return;
    asked.current.add(siteId);
    fetch(`/api/dashboard/search?site=${encodeURIComponent(siteId)}`)
      .then((res) => (res.ok ? (res.json() as Promise<SearchPayload>) : null))
      .then((payload) => {
        if (payload) setKnown((all) => ({ ...all, [siteId]: payload }));
        else asked.current.delete(siteId);
      })
      .catch(() => asked.current.delete(siteId));
  }, [siteId]);

  useEffect(() => {
    const toggle = () => {
      const box = dialog.current;
      if (!box) return;
      if (box.open) {
        box.close();
        return;
      }
      setQuery("");
      setAt(0);
      box.showModal();
      input.current?.focus();
      load();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("okur:open-palette", toggle);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("okur:open-palette", toggle);
    };
  }, [load]);

  const items = useMemo<Item[]>(() => {
    const go = (path: string, changes: Record<string, string | null> = {}) => () => {
      const next = new URLSearchParams();
      for (const key of ["days", "section"]) {
        const value = params.get(key);
        if (value) next.set(key, value);
      }
      if (siteId) next.set("site", siteId);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      router.push(`${path}?${next.toString()}`);
    };
    const stay = (allowed: string[], changes: Record<string, string | null>) => () => {
      if (!allowed.includes(pathname)) {
        go("/dashboard", changes)();
        return;
      }
      const next = new URLSearchParams(params.toString());
      next.delete("show");
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    };

    const list: Item[] = [
      { id: "go-overview", group: "Go to", label: "Overview", words: "home dashboard", run: go("/dashboard") },
      { id: "go-articles", group: "Go to", label: "Articles", words: "posts", run: go("/dashboard/articles") },
      { id: "go-visitors", group: "Go to", label: "Visitors", words: "readers people", run: go("/dashboard/visitors") },
      {
        id: "go-sites",
        group: "Go to",
        label: "Sites",
        words: "setup snippet install verify settings share",
        run: go("/dashboard/sites"),
      },
    ];
    const found = known[siteId];
    const page = (p: CommandPalettePageItem): Item => ({
      id: `page-${p.path}`,
      group: p.isArticle ? "Articles" : "Other pages",
      label: p.title || p.path,
      note: p.title ? p.path : undefined,
      run: go("/dashboard/article", { path: p.path, section: null }),
    });
    list.push(...(found?.pages ?? []).filter((p) => p.isArticle).map(page));
    list.push(...(found?.pages ?? []).filter((p) => !p.isArticle).map(page));

    const windows = [...Object.keys(EXPORTABLE), "/dashboard/article"];
    for (const [value, label] of Object.entries(WINDOW_LABELS)) {
      list.push({ id: `days-${value}`, group: "Show", label: `Last ${label}`, run: stay(windows, { days: value }) });
    }
    if (site && site.config.sections.length > 0) {
      const areas = Object.keys(EXPORTABLE);
      list.push({ id: "area-all", group: "Show", label: "All pages", run: stay(areas, { section: null }) });
      for (const section of site.config.sections) {
        list.push({
          id: `area-${section.id}`,
          group: "Show",
          label: `Only ${section.label}`,
          note: section.prefix,
          run: stay(areas, { section: section.id }),
        });
      }
      list.push({ id: "area-other", group: "Show", label: "Only other pages", run: stay(areas, { section: "other" }) });
    }
    for (const other of sites) {
      if (other.id === siteId) continue;
      list.push({
        id: `site-${other.id}`,
        group: "Sites",
        label: `Switch to ${other.name}`,
        note: other.domains[0],
        run: () => router.push(`/dashboard?site=${encodeURIComponent(other.id)}&days=${encodeURIComponent(days)}`),
      });
    }
    list.push({ id: "site-new", group: "Sites", label: "Add a site", run: go("/dashboard/sites", { new: "1" }) });
    list.push({ id: "theme", group: "Do", label: "Switch between day and night", note: "Alt M", words: "dark light theme", run: flipTheme });
    const kind = EXPORTABLE[pathname];
    if (kind && siteId) {
      for (const format of ["csv", "json"]) {
        list.push({
          id: `export-${format}`,
          group: "Do",
          label: `Export as ${format.toUpperCase()}`,
          words: "download",
          run: () => {
            const next = new URLSearchParams(params.toString());
            next.set("site", siteId);
            next.set("kind", kind);
            next.set("format", format);
            window.location.assign(`/api/dashboard/export?${next.toString()}`);
          },
        });
      }
    }
    if (mode === "protected") {
      list.push({ id: "sign-out", group: "Do", label: "Sign out", words: "log out", run: () => void signOut() });
    }
    return list;
  }, [known, siteId, site, sites, days, params, pathname, router, mode]);

  const text = query.trim().toLowerCase();
  const found = useMemo<Item[]>(() => {
    const words = text.split(/\s+/).filter(Boolean);
    const matches = items.filter((item) => {
      const hay = `${item.group} ${item.label} ${item.note ?? ""} ${item.words ?? ""}`.toLowerCase();
      return words.every((word) => hay.includes(word));
    });
    if (text.length < 2) return matches;
    // People are listed only when somebody asks for them by name or by code
    const people = (known[siteId]?.visitors ?? [])
      .filter((v) => v.name.toLowerCase().includes(text) || (text.length > 3 && v.code.startsWith(text)))
      .slice(0, 5)
      .map<Item>((v) => ({
        id: `visitor-${v.hash}`,
        group: "Visitors, last 30 days",
        label: v.name,
        note: `${v.code}, ${formatDay(v.lastTs)}`,
        run: () =>
          router.push(
            `/dashboard/visitor?site=${encodeURIComponent(siteId)}&id=${v.hash}&days=${encodeURIComponent(days)}`
          ),
      }));
    return [...people, ...matches];
  }, [items, text, known, siteId, days, router]);

  const move = (to: number) => {
    const next = (to + found.length) % (found.length || 1);
    setAt(next);
    hits.current?.querySelector(`#hit${next}`)?.scrollIntoView({ block: "nearest" });
  };
  const run = (item: Item | undefined) => {
    if (!item) return;
    dialog.current?.close();
    item.run();
  };

  const groups: Array<{ name: string; from: number; items: Item[] }> = [];
  found.forEach((item, i) => {
    const last = groups[groups.length - 1];
    if (last?.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, from: i, items: [item] });
  });

  return (
    <dialog
      id="palette"
      ref={dialog}
      aria-label="Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <input
        id="q"
        ref={input}
        type="text"
        role="combobox"
        aria-label="Search"
        aria-expanded="true"
        aria-controls="hits"
        aria-autocomplete="list"
        aria-activedescendant={found[at] ? `hit${at}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Find an article or a visitor"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setAt(0);
          if (hits.current) hits.current.scrollTop = 0;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            move(at + 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            move(at - 1);
          } else if (e.key === "Enter") {
            e.preventDefault();
            run(found[at]);
          }
        }}
      />
      <div id="hits" ref={hits} role="listbox" aria-label="Results">
        {groups.map((group) => (
          <div key={group.name} role="group" aria-label={group.name}>
            <p>{group.name}</p>
            {group.items.map((item, i) => {
              const index = group.from + i;
              return (
                <div
                  key={item.id}
                  id={`hit${index}`}
                  className="hit"
                  role="option"
                  aria-selected={index === at}
                  onPointerMove={() => {
                    if (index !== at) setAt(index);
                  }}
                  onClick={() => run(item)}
                >
                  <span>{item.label}</span>
                  {item.note && <small>{item.note}</small>}
                </div>
              );
            })}
          </div>
        ))}
        {found.length === 0 && (
          <p className="none">Nothing called “{query.trim()}”. Try a word from a title, or a window such as 7.</p>
        )}
      </div>
    </dialog>
  );
}
