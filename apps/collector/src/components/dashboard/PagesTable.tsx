// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DayWindow, PageRow } from "@/db/dashboard";
import { formatDuration } from "@/lib/reading";
import { EmptyMascot } from "./EmptyMascot";

interface PagesTableProps {
  siteId: string;
  days: DayWindow;
  pages: PageRow[];
}

type SortColumn = "visitors" | "views" | "engaged" | "words" | "readPct";

function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function readPctOf(row: PageRow): number {
  const total = row.readCount + row.skimCount + row.leftEarlyCount;
  return pct(row.readCount, total);
}

/** Articles ledger: sortable columns, J/K moves row selection, Enter opens the article. */
export function PagesTable({ siteId, days, pages }: PagesTableProps) {
  const router = useRouter();
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [sortCol, setSortCol] = useState<SortColumn>("views");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const rowRefs = useRef<Array<HTMLTableRowElement | null>>([]);
  const kbNavRef = useRef(false);

  const sortedPages = useMemo(() => {
    const copy = [...pages];
    const mult = sortDir === "desc" ? -1 : 1;
    copy.sort((a, b) => {
      let av = 0;
      let bv = 0;
      switch (sortCol) {
        case "visitors":
          av = a.visitors;
          bv = b.visitors;
          break;
        case "views":
          av = a.views;
          bv = b.views;
          break;
        case "engaged":
          av = a.medianEngagedMs;
          bv = b.medianEngagedMs;
          break;
        case "words":
          av = a.words ?? 0;
          bv = b.words ?? 0;
          break;
        case "readPct":
          av = readPctOf(a);
          bv = readPctOf(b);
          break;
      }
      if (av !== bv) return (av - bv) * mult;
      return b.views - a.views || a.path.localeCompare(b.path);
    });
    return copy;
  }, [pages, sortCol, sortDir]);

  const toggleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
    setSelectedIdx(-1);
  };

  const hrefFor = (path: string) =>
    `/dashboard/article?site=${encodeURIComponent(siteId)}&path=${encodeURIComponent(path)}&days=${days}`;

  useEffect(() => {
    if (!kbNavRef.current || selectedIdx < 0) return;
    kbNavRef.current = false;
    rowRefs.current[selectedIdx]?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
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
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (sortedPages.length === 0) return;

      if (event.key === "j" || event.key === "J") {
        event.preventDefault();
        kbNavRef.current = true;
        setSelectedIdx((prev) => (prev < sortedPages.length - 1 ? prev + 1 : 0));
      } else if (event.key === "k" || event.key === "K") {
        event.preventDefault();
        kbNavRef.current = true;
        setSelectedIdx((prev) => (prev > 0 ? prev - 1 : sortedPages.length - 1));
      } else if (event.key === "Enter" && selectedIdx >= 0) {
        if (target?.closest('a, button, summary, [role="button"], [role="tab"]')) {
          return;
        }
        const chosen = sortedPages[selectedIdx];
        if (chosen) {
          event.preventDefault();
          router.push(hrefFor(chosen.path));
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sortedPages, selectedIdx, router, siteId, days]);

  if (pages.length === 0) {
    return <EmptyMascot size="md" title="No articles recorded in this window" />;
  }

  const SortHeader = ({
    col,
    label,
    className,
  }: {
    col: SortColumn;
    label: string;
    className?: string;
  }) => {
    const active = sortCol === col;
    return (
      <th
        className={className}
        aria-sort={active ? (sortDir === "desc" ? "descending" : "ascending") : "none"}
      >
        <button
          type="button"
          className="okur-th-sort"
          data-active={active ? "true" : undefined}
          onClick={() => toggleSort(col)}
        >
          <span>{label}</span>
          {active ? (
            sortDir === "desc" ? (
              <ArrowDown size={11} aria-hidden="true" />
            ) : (
              <ArrowUp size={11} aria-hidden="true" />
            )
          ) : (
            <ChevronsUpDown size={11} aria-hidden="true" style={{ opacity: 0.45 }} />
          )}
        </button>
      </th>
    );
  };

  return (
    <div className="okur-table-wrap">
      <div className="okur-outcome-key" aria-hidden="true">
        <span>
          <i className="okur-swatch" style={{ background: "var(--read)" }} />
          Read
        </span>
        <span>
          <i className="okur-swatch" style={{ background: "var(--skim)" }} />
          Skimmed
        </span>
        <span>
          <i className="okur-swatch" style={{ background: "var(--left-early)" }} />
          Left early
        </span>
      </div>
      <table className="okur-table">
        <thead>
          <tr>
            <th>Post</th>
            <SortHeader col="visitors" label="Visitors" className="num" />
            <SortHeader col="views" label="Views" className="num opt" />
            <SortHeader col="engaged" label="Engaged" className="num opt" />
            <SortHeader col="words" label="Words" className="num opt" />
            <SortHeader col="readPct" label="Read / skim / left" className="outcome" />
          </tr>
        </thead>
        <tbody onMouseLeave={() => setSelectedIdx(-1)}>
          {sortedPages.map((row, idx) => {
            const total = row.readCount + row.skimCount + row.leftEarlyCount;
            const readPct = pct(row.readCount, total);
            const skimPct = pct(row.skimCount, total);
            const leftPct = total > 0 ? Math.max(0, 100 - readPct - skimPct) : 0;
            const rowHref = hrefFor(row.path);

            return (
              <tr
                key={row.path}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                data-kb-selected={selectedIdx === idx ? "true" : undefined}
                data-clickable="true"
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a, button")) return;
                  if (window.getSelection()?.toString()) return;
                  router.push(rowHref);
                }}
              >
                <td>
                  <Link href={rowHref} className="okur-post-cell">
                    {row.title ? (
                      <>
                        <span className="okur-post-title">{row.title}</span>
                        <span className="okur-post-path">{row.path}</span>
                      </>
                    ) : (
                      <span className="okur-path-link">{row.path}</span>
                    )}
                  </Link>
                </td>
                <td className="num">{row.visitors.toLocaleString()}</td>
                <td className="num opt">{row.views.toLocaleString()}</td>
                <td className="num opt">{formatDuration(row.medianEngagedMs)}</td>
                <td className="num opt">{row.words ? row.words.toLocaleString() : "-"}</td>
                <td className="outcome">
                  <div className="okur-mini-outcome">
                    <div
                      className="okur-mini-bar"
                      role="img"
                      aria-label={`Read ${readPct}%, skimmed ${skimPct}%, left early ${leftPct}%`}
                    >
                      <span className="seg-read" style={{ width: `${readPct}%` }} />
                      <span className="seg-skim" style={{ width: `${skimPct}%` }} />
                      <span className="seg-left" style={{ width: `${leftPct}%` }} />
                    </div>
                    <span className="okur-mini-figures">
                      <strong className="okur-fig-read">{readPct}%</strong>
                      <span className="okur-fig-sep">·</span>
                      <span className="okur-fig-skim">{skimPct}%</span>
                      <span className="okur-fig-sep">·</span>
                      <span>{leftPct}%</span>
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
