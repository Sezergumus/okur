// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef, useState } from "react";
import { formatDuration } from "@/lib/reading";
import { countOf, formatNumber, pct } from "@/lib/format";
import { Split, Trace } from "./bits";
import { QuickLink } from "./QuickLink";

export interface BarRow {
  key: string;
  name: string;
  sub?: string;
  icon?: React.ReactNode;
  href?: string;
  /** This row is the filter that is on. */
  active?: boolean;
  views: number;
  visitors: number;
  articleViews: number;
  reads: number;
  skims: number;
  lefts: number;
  medianEngagedMs?: number;
}

type Order = "views" | "rate";

interface TabItem {
  key: string;
  label: string;
  content: React.ReactNode;
}

/** Headings that switch what is under them. With one item it is simply the heading. */
export function HeadTabs({ label, tabs, start }: { label: string; tabs: TabItem[]; start?: string }) {
  const [chosen, setChosen] = useState(start ?? tabs[0]?.key);
  const list = useRef<HTMLDivElement>(null);
  const current = tabs.find((tab) => tab.key === chosen) ?? tabs[0];
  if (!current) return null;
  if (tabs.length === 1) {
    return (
      <section>
        <div className="head">
          <h2>{current.label}</h2>
        </div>
        {current.content}
      </section>
    );
  }
  return (
    <section>
      <div className="head">
        <div
          className="tabs"
          role="tablist"
          aria-label={label}
          ref={list}
          onKeyDown={(e) => {
            const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!by) return;
            e.preventDefault();
            const next = (tabs.indexOf(current) + by + tabs.length) % tabs.length;
            setChosen(tabs[next]!.key);
            list.current?.querySelectorAll("button")[next]?.focus();
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={tab === current}
              tabIndex={tab === current ? 0 : -1}
              onClick={() => setChosen(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" aria-label={current.label}>
        {current.content}
      </div>
    </section>
  );
}

interface BarListProps {
  rows: BarRow[];
  /** "outcome" splits each bar into read, skimmed and left early. "trace" is the light version. */
  look?: "outcome" | "trace";
  /** Offers views and read rate as the order. */
  sortable?: boolean;
  limit?: number;
  empty: string;
}

/** A ranked list. The bar is everyone who opened an article, the yellow in it is who read to the end. */
export function BarList({ rows, look = "trace", sortable = false, limit = rows.length, empty }: BarListProps) {
  const [order, setOrder] = useState<Order>("views");
  if (rows.length === 0) return <p className="none">{empty}</p>;

  // Without a single article view there is no read rate, so the bars show visits
  const reading = rows.some((row) => row.articleViews > 0);
  const size = (row: BarRow) => (reading ? row.articleViews : row.views);
  const most = Math.max(1, ...rows.map(size));
  const shown = [...rows]
    .sort((a, b) =>
      order === "rate" && reading
        ? pct(b.reads, b.articleViews) - pct(a.reads, a.articleViews) || size(b) - size(a)
        : size(b) - size(a) || b.views - a.views
    )
    .slice(0, limit);

  return (
    <>
      {sortable && reading && rows.length > 1 && (
        <div className="sort" role="group" aria-label="Order">
          {(
            [
              ["views", "Views"],
              ["rate", "Read rate"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={order === key} onClick={() => setOrder(key)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <ol className={look === "outcome" ? "list arts" : "list"}>
        {shown.map((row) => {
          const rate = pct(row.reads, row.articleViews);
          const body = (
            <>
              <span className="name">
                {row.icon}
                <span>{row.name}</span>
                {row.sub && <small>{row.sub}</small>}
              </span>
              <span className="pct">
                {row.articleViews > 0 ? `${rate}%` : reading ? "·" : formatNumber(row.views)}
              </span>
              <span className="line">
                <span className="track">
                  {look === "outcome" && reading ? (
                    <Split {...row} max={most} />
                  ) : (
                    <Trace
                      share={size(row) / most}
                      fill={row.articleViews > 0 ? row.reads / row.articleViews : 0}
                    />
                  )}
                </span>
                <span className="meta">
                  {look === "outcome" ? (
                    <>
                      {countOf(size(row), "view")}
                      {row.medianEngagedMs !== undefined && (
                        <span className="x">, {formatDuration(row.medianEngagedMs)} median</span>
                      )}
                    </>
                  ) : row.articleViews > 0 ? (
                    `${formatNumber(row.reads)} of ${formatNumber(row.articleViews)}`
                  ) : (
                    countOf(row.visitors, "visitor")
                  )}
                </span>
              </span>
            </>
          );
          const label =
            row.articleViews > 0
              ? `${row.name}: ${rate}% read, ${row.reads} of ${row.articleViews} article views`
              : `${row.name}: ${row.views} views`;
          const title = `${countOf(row.visitors, "visitor")}, ${countOf(row.views, "view")}`;
          return (
            <li key={row.key}>
              {row.href ? (
                <QuickLink
                  className="row"
                  href={row.href}
                  scroll={row.active === undefined}
                  aria-label={row.active ? `${label}. Filter is on, select to remove it` : label}
                  aria-current={row.active ? "true" : undefined}
                  aria-description={title}
                  data-tip={title}
                >
                  {body}
                </QuickLink>
              ) : (
                <div className="row" data-tip={title}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
