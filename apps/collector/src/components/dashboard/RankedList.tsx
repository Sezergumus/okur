// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowUpRight, Filter, X } from "lucide-react";
import Link from "next/link";
import { EmptyMascot } from "./EmptyMascot";

export interface RankedRow {
  key: string;
  icon?: React.ReactNode;
  label: React.ReactNode;
  sub?: React.ReactNode;
  href?: string;
  actionKind?: "navigate" | "filter";
  values: React.ReactNode[];
  /** Raw value the proportional bar is drawn from (usually visitors). */
  bar: number;
  highlight?: boolean;
  active?: boolean;
}

/** Plausible-style list: label over a proportional bar, metrics on the right. */
export function RankedList({
  columns,
  rows,
  emptyText = "Nothing recorded in this window.",
}: {
  columns: string[];
  rows: RankedRow[];
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return <EmptyMascot size="sm">{emptyText}</EmptyMascot>;
  }
  const max = rows.reduce((acc, r) => Math.max(acc, r.bar), 1);

  return (
    <div className="okur-ranked" style={{ ["--metric-cols" as string]: columns.length - 1 }}>
      <div className="okur-ranked-head" aria-hidden="true">
        {columns.map((c, i) => (
          <span key={c} className={i === 0 ? undefined : i === 1 ? "num" : "num opt"}>
            {c}
          </span>
        ))}
      </div>
      <ul>
        {rows.map((row) => {
          const affordance =
            row.href && row.actionKind === "navigate" ? (
              <span className="okur-ranked-affordance" aria-hidden="true">
                <ArrowUpRight size={13} />
              </span>
            ) : row.href && row.actionKind === "filter" ? (
              <span className="okur-ranked-affordance" aria-hidden="true">
                {row.active ? <X size={12} /> : <Filter size={11} />}
              </span>
            ) : null;

          const label = (
            <>
              <span
                className="okur-ranked-bar"
                style={{ width: `${Math.max(1.5, (row.bar / max) * 100)}%` }}
                aria-hidden="true"
              />
              {row.icon && <span className="okur-ranked-icon">{row.icon}</span>}
              <span className="okur-ranked-text">
                <span className="okur-ranked-main">{row.label}</span>
                {row.sub && <span className="okur-ranked-sub">{row.sub}</span>}
              </span>
              {affordance}
            </>
          );
          return (
            <li
              key={row.key}
              className="okur-ranked-row"
              data-highlight={row.highlight || row.active ? "true" : undefined}
              data-active={row.active ? "true" : undefined}
            >
              {row.href ? (
                <Link
                  href={row.href}
                  className="okur-ranked-label"
                  aria-current={row.active ? "true" : undefined}
                >
                  {label}
                </Link>
              ) : (
                <div className="okur-ranked-label">{label}</div>
              )}
              {row.values.map((v, i) => {
                const colLabel = columns[i + 1];
                return (
                  <span key={i} className={i === 0 ? "num" : "num opt"}>
                    {v}
                    {colLabel && <span className="okur-sr-only"> {colLabel.toLowerCase()}</span>}
                  </span>
                );
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
