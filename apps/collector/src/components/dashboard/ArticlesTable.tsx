// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useState } from "react";
import { formatNumber, pct } from "@/lib/format";
import { formatDuration } from "@/lib/reading";
import { Split } from "./bits";
import { QuickLink } from "./QuickLink";
import { RowKeys } from "./RowKeys";

export interface ArticleTableRow {
  path: string;
  title: string;
  href: string;
  views: number;
  visitors: number;
  medianEngagedMs: number;
  words: number;
  reads: number;
  skims: number;
  lefts: number;
  /** First recorded visit in milliseconds, 0 when it is as old as the tracking. */
  since: number;
  sinceLabel: string;
  /** "up 12%", "new", or nothing. */
  change: string;
}

type Column = "title" | "rate" | "views" | "visitors" | "median" | "words" | "since";

const COLUMNS: Array<{ key: Column; label: string; className: string }> = [
  { key: "title", label: "Article", className: "" },
  { key: "rate", label: "Read to the end", className: "" },
  { key: "views", label: "Views", className: "num views" },
  { key: "visitors", label: "Visitors", className: "num people" },
  { key: "median", label: "Median time", className: "num ms" },
  { key: "words", label: "Words", className: "num w" },
  { key: "since", label: "First seen", className: "num age" },
];
const PAGE = 40;

const articleViews = (r: ArticleTableRow) => r.reads + r.skims + r.lefts;

function valueOf(row: ArticleTableRow, key: Column): number | string {
  switch (key) {
    case "title":
      return row.title.toLowerCase();
    case "rate":
      return articleViews(row) > 0 ? row.reads / articleViews(row) : -1;
    case "median":
      return row.medianEngagedMs;
    default:
      return row[key];
  }
}

export function ArticlesTable({ rows, compare }: { rows: ArticleTableRow[]; compare: string }) {
  const [sort, setSort] = useState<{ key: Column; down: boolean }>({ key: "views", down: true });
  const [shown, setShown] = useState(PAGE);
  const most = Math.max(1, ...rows.map(articleViews));
  const sorted = [...rows].sort((a, b) => {
    const x = valueOf(a, sort.key);
    const y = valueOf(b, sort.key);
    if (x === y) return b.views - a.views;
    return (x < y ? -1 : 1) * (sort.down ? -1 : 1);
  });

  return (
    <section className="ledger">
      <RowKeys rows=".ledger .title a" />
      <table>
        <thead>
          <tr>
            {COLUMNS.map((column) => {
              const on = sort.key === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  className={column.className || undefined}
                  colSpan={column.key === "rate" ? 2 : undefined}
                  aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined}
                >
                  <button
                    type="button"
                    className={on ? (sort.down ? "down" : "up") : undefined}
                    onClick={() =>
                      setSort(on ? { ...sort, down: !sort.down } : { key: column.key, down: column.key !== "title" })
                    }
                  >
                    {column.label}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((row) => {
            const total = articleViews(row);
            return (
              <tr key={row.path}>
                <td className="title">
                  <QuickLink href={row.href}>{row.title}</QuickLink>
                  <small>{row.path}</small>
                </td>
                <td className="bar">{total > 0 && <Split {...row} max={most} />}</td>
                <td className="rate">{total > 0 ? `${pct(row.reads, total)}%` : "·"}</td>
                <td className="num views" data-l=" views">
                  {formatNumber(row.views)}
                  <small>{row.change || "\u00a0"}</small>
                </td>
                <td className="num people" data-l=" visitors">
                  {formatNumber(row.visitors)}
                </td>
                <td className="num ms" data-l=" median">
                  {formatDuration(row.medianEngagedMs)}
                </td>
                <td className="num w" data-l=" words">
                  {row.words > 0 ? formatNumber(row.words) : "·"}
                </td>
                <td className="num age">{row.sinceLabel}</td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td className="none" colSpan={8}>
                No article views here. Try a longer window or another part of the site.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {rows.length > 0 && (
        <div className="under">
          {shown < rows.length && (
            <button type="button" className="btn hollow" onClick={() => setShown(shown + PAGE)}>
              Show {Math.min(PAGE, rows.length - shown)} more
            </button>
          )}
          <p className="rest">
            Up and down compare the views with the {compare} before. Move through the rows with <kbd>J</kbd>{" "}
            and <kbd>K</kbd>.
          </p>
        </div>
      )}
    </section>
  );
}
