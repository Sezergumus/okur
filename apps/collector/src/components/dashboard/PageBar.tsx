// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { DayWindow, PathSectionFilter, SiteSectionConfig } from "@/db/dashboard";
import { WINDOW_LABELS } from "@/lib/format";
import { getSiteSectionOptions } from "@/lib/site-config";

const WINDOWS: DayWindow[] = [1, 7, 30, 90];

export interface FilterChip {
  label: string;
  clearHref: string;
}

interface PageBarProps {
  /** The dates on screen, written by the server. */
  when: string;
  back?: { href: string; label: string };
  days?: DayWindow;
  section?: PathSectionFilter;
  sections?: SiteSectionConfig[];
  exportKind?: "overview" | "articles" | "visitors";
  chips?: FilterChip[];
}

const EXPORT_NOTE = { overview: "Pages", articles: "Articles", visitors: "Visitors" } as const;

export function PageBar({ when, back, days, section = "all", sections = [], exportKind, chips = [] }: PageBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [shownDays, setShownDays] = useOptimistic(days);
  const [shownSection, setShownSection] = useOptimistic(section);
  const areas = getSiteSectionOptions(sections);

  const go = (changes: Record<string, string | null>, show: () => void) => {
    const next = new URLSearchParams(params.toString());
    next.delete("show");
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    startTransition(() => {
      show();
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    });
  };

  return (
    <div className="bar-row" aria-busy={pending}>
      {back && (
        <Link className="back" href={back.href}>
          {back.label}
        </Link>
      )}
      {exportKind && areas.length > 0 && (
        <label className="site area">
          <span className="sr">Part of the site</span>
          <select
            value={shownSection}
            onChange={(e) => {
              const value = e.target.value;
              go({ section: value === "all" ? null : value }, () => setShownSection(value));
            }}
          >
            {areas.map((area) => (
              <option key={area.value} value={area.value}>
                {area.value === "all" ? "All pages" : area.value === "other" ? "Other pages" : area.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {shownDays !== undefined && (
        <div className="seg days" role="group" aria-label="Time window">
          {WINDOWS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === shownDays}
              aria-label={`Last ${WINDOW_LABELS[value]}`}
              onClick={() => go({ days: String(value) }, () => setShownDays(value))}
            >
              {value === 1 ? "24h" : `${value}d`}
            </button>
          ))}
        </div>
      )}
      <p className="when">{when}</p>
      {exportKind && days !== undefined && (
        <ExportMenu
          kind={exportKind}
          note={`${EXPORT_NOTE[exportKind]} from the last ${WINDOW_LABELS[days]}${chips.length > 0 || section !== "all" ? ", with your filters" : ""}`}
        />
      )}
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.clearHref}
              scroll={false}
              prefetch={false}
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ExportMenu({ kind, note }: { kind: string; note: string }) {
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector("a")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const href = (format: "csv" | "json") => {
    const next = new URLSearchParams(params.toString());
    next.set("kind", kind);
    next.set("format", format);
    return `/api/dashboard/export?${next.toString()}`;
  };

  return (
    <div className="menu" ref={box}>
      <button
        ref={button}
        type="button"
        className="quiet"
        aria-expanded={open}
        aria-controls="exportMenu"
        onClick={() => setOpen(!open)}
      >
        Export
      </button>
      <div id="exportMenu" hidden={!open}>
        <p>{note}</p>
        <a href={href("csv")} download onClick={() => setOpen(false)}>
          <b>CSV</b> for a spreadsheet
        </a>
        <a href={href("json")} download onClick={() => setOpen(false)}>
          <b>JSON</b> for code
        </a>
      </div>
    </div>
  );
}
