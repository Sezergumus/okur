// SPDX-License-Identifier: AGPL-3.0-only
import type { EventSummaryRow } from "@/db/dashboard";
import { formatNumber, pct } from "@/lib/format";
import { QuickLink } from "./QuickLink";

/** Custom events. Opening one shows what its properties held and offers it as a filter. */
export function EventList({
  events,
  activeEvent,
  hrefs,
}: {
  events: EventSummaryRow[];
  activeEvent?: string;
  hrefs: Record<string, string>;
}) {
  if (events.length === 0) {
    return (
      <p className="none">
        No custom events in this window. Send one with <code>window.okur.track</code>.
      </p>
    );
  }
  return (
    <ol className="list events">
      {events.map((event) => (
        <li key={event.name}>
          <details open={activeEvent === event.name}>
            <summary className="row">
              <span className="name">{event.name}</span>
              <span className="pct">{formatNumber(event.count)}</span>
              <span className="line meta">
                on {formatNumber(event.uniqueViews)} {event.uniqueViews === 1 ? "page view" : "page views"}
              </span>
            </summary>
            <div className="props">
              {event.propBreakdowns.map((group) => {
                const total = group.values.reduce((sum, v) => sum + v.count, 0);
                return (
                  <dl key={group.key}>
                    <dt>{group.key}</dt>
                    {group.values.map((v) => (
                      <dd key={v.value}>
                        <span>{v.value}</span>
                        <span>
                          {formatNumber(v.count)}, {pct(v.count, total)}%
                        </span>
                      </dd>
                    ))}
                  </dl>
                );
              })}
              <QuickLink className="plain-link" href={hrefs[event.name] ?? "/dashboard"} scroll={false}>
                {activeEvent === event.name ? "Remove this filter" : "Show only visits with this event"}
              </QuickLink>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
