// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { ChevronRight, Filter } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { EventSummaryRow } from "@/db/dashboard";
import { formatEventProps } from "@/lib/format";
import { EmptyMascot } from "./EmptyMascot";

interface CustomEventsPanelProps {
  events: EventSummaryRow[];
  activeEvent?: string;
  filterHrefs: Record<string, string>;
}

export function CustomEventsPanel({
  events,
  activeEvent,
  filterHrefs,
}: CustomEventsPanelProps) {
  const [expanded, setExpanded] = useState<string | null>(activeEvent ?? null);

  if (events.length === 0) {
    return <EmptyMascot size="sm">No custom events yet (window.okur.track).</EmptyMascot>;
  }

  const max = events.reduce((acc, ev) => Math.max(acc, ev.count), 1);

  return (
    <div className="okur-ranked" style={{ ["--metric-cols" as string]: 2 }}>
      <div className="okur-ranked-head">
        <span>Event</span>
        <span className="num">Count</span>
        <span className="num opt">Pageviews</span>
      </div>
      <ul>
        {events.map((ev) => {
          const isOpen = expanded === ev.name;
          const isFiltered = activeEvent === ev.name;
          const sample = formatEventProps(ev.sampleProps);

          return (
            <li key={ev.name} className="okur-event-item">
              <div
                className="okur-ranked-row"
                data-highlight={isFiltered ? "true" : undefined}
                data-active={isFiltered ? "true" : undefined}
              >
                <button
                  type="button"
                  className="okur-ranked-label okur-ranked-button"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded(isOpen ? null : ev.name)}
                >
                  <span
                    className="okur-ranked-bar"
                    style={{ width: `${Math.max(1.5, (ev.count / max) * 100)}%` }}
                    aria-hidden="true"
                  />
                  <ChevronRight
                    size={13}
                    className="okur-event-chevron"
                    data-open={isOpen ? "true" : "false"}
                    aria-hidden="true"
                  />
                  <span className="okur-ranked-text">
                    <span className="okur-ranked-main okur-mono">{ev.name}</span>
                    {sample && <span className="okur-ranked-sub">{sample}</span>}
                  </span>
                </button>
                <span className="num">{ev.count.toLocaleString()}</span>
                <span className="num opt">{ev.uniqueViews.toLocaleString()}</span>
              </div>

              <div
                className="okur-event-props-wrap"
                data-open={isOpen ? "true" : "false"}
                aria-hidden={!isOpen}
              >
                <div className="okur-event-props-inner">
                  <div className="okur-event-props-panel">
                    <div className="okur-event-props-head">
                      <span>Property distribution</span>
                      <Link
                        href={filterHrefs[ev.name] ?? "/dashboard"}
                        className="okur-btn okur-btn-compact"
                        tabIndex={isOpen ? undefined : -1}
                      >
                        <Filter size={11} aria-hidden="true" />
                        {isFiltered ? "Clear event filter" : "Filter overview"}
                      </Link>
                    </div>

                    {ev.propBreakdowns.length === 0 ? (
                      <p className="okur-muted" style={{ margin: 0, fontSize: "0.75rem" }}>
                        Triggered without custom properties.
                      </p>
                    ) : (
                      <div className="okur-event-props-groups">
                        {ev.propBreakdowns.map((group) => {
                          const groupTotal = group.values.reduce((sum, v) => sum + v.count, 0) || 1;
                          return (
                            <div key={group.key} className="okur-event-prop-group">
                              <div className="okur-event-prop-key">{group.key}</div>
                              <ul className="okur-event-prop-values">
                                {group.values.map((val) => {
                                  const pct = Math.round((val.count / groupTotal) * 100);
                                  return (
                                    <li key={val.value} className="okur-event-prop-row">
                                      <span className="okur-mono">{val.value}</span>
                                      <span className="okur-event-prop-bar-wrap" aria-hidden="true">
                                        <span
                                          className="okur-event-prop-bar"
                                          style={{ width: `${Math.max(3, pct)}%` }}
                                        />
                                      </span>
                                      <span className="okur-mono okur-muted">
                                        {val.count} ({pct}%)
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
