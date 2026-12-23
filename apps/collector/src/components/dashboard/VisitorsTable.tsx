// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { EmptyMascot } from "./EmptyMascot";

type VisitorFilter = "all" | "readers" | "events";

export interface RenderedVisitorRow {
  hash: string;
  reads: number;
  events: number;
  lastTs?: string;
  href: string;
  cells: React.ReactNode;
}

interface VisitorsTableProps {
  rows: RenderedVisitorRow[];
}

type RecencyGroupKey = "active" | "today" | "earlier";

const ACTIVE_WINDOW_MS = 5 * 60_000;

function recencyBucket(iso: string | undefined, nowMs: number, todayUtc: string): RecencyGroupKey {
  if (!iso) return "earlier";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "earlier";
  if (nowMs - ts <= ACTIVE_WINDOW_MS && nowMs - ts >= -60_000) return "active";
  if (iso.slice(0, 10) === todayUtc) return "today";
  return "earlier";
}

export function VisitorsTable({ rows }: VisitorsTableProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<VisitorFilter>("all");
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const rowRefs = useRef<Array<HTMLTableRowElement | null>>([]);
  const kbNavRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const filtered = useMemo(() => {
    if (filter === "readers") return rows.filter((v) => v.reads > 0);
    if (filter === "events") return rows.filter((v) => v.events > 0);
    return rows;
  }, [rows, filter]);

  const grouped = useMemo(() => {
    const todayUtc = new Date(nowMs).toISOString().slice(0, 10);
    const buckets: Record<RecencyGroupKey, Array<{ row: RenderedVisitorRow; flatIdx: number }>> = {
      active: [],
      today: [],
      earlier: [],
    };
    filtered.forEach((row, flatIdx) => {
      const key = recencyBucket(row.lastTs, nowMs, todayUtc);
      buckets[key].push({ row, flatIdx });
    });

    const out: Array<{
      key: RecencyGroupKey;
      label: string;
      live?: boolean;
      items: Array<{ row: RenderedVisitorRow; flatIdx: number }>;
    }> = [];
    if (buckets.active.length > 0) {
      out.push({ key: "active", label: "Active now (last 5 min)", live: true, items: buckets.active });
    }
    if (buckets.today.length > 0) {
      out.push({ key: "today", label: "Today (UTC)", items: buckets.today });
    }
    if (buckets.earlier.length > 0) {
      out.push({ key: "earlier", label: "Earlier in window", items: buckets.earlier });
    }
    return out;
  }, [filtered, nowMs]);

  const readersCount = useMemo(() => rows.filter((v) => v.reads > 0).length, [rows]);
  const eventsCount = useMemo(() => rows.filter((v) => v.events > 0).length, [rows]);

  useEffect(() => {
    setSelectedIdx(-1);
  }, [filter]);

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
      if (filtered.length === 0) return;

      if (event.key === "j" || event.key === "J") {
        event.preventDefault();
        kbNavRef.current = true;
        setSelectedIdx((prev) => (prev < filtered.length - 1 ? prev + 1 : 0));
      } else if (event.key === "k" || event.key === "K") {
        event.preventDefault();
        kbNavRef.current = true;
        setSelectedIdx((prev) => (prev > 0 ? prev - 1 : filtered.length - 1));
      } else if (event.key === "Enter" && selectedIdx >= 0) {
        if (target?.closest('a, button, summary, [role="button"], [role="tab"]')) {
          return;
        }
        const chosen = filtered[selectedIdx];
        if (chosen) {
          event.preventDefault();
          router.push(chosen.href);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, selectedIdx, router]);

  return (
    <section className="okur-block">
      <div className="okur-block-head">
        <div className="okur-visitors-head-left">
          <h2 className="okur-block-title">
            Most recent <span className="okur-count">{filtered.length}</span>
          </h2>
          {rows.length > 0 && (
            <div className="okur-segmented okur-segmented-sm" role="group" aria-label="Filter visitors">
              <button
                type="button"
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                All ({rows.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === "readers"}
                onClick={() => setFilter("readers")}
              >
                Readers ({readersCount})
              </button>
              <button
                type="button"
                aria-pressed={filter === "events"}
                onClick={() => setFilter("events")}
              >
                With events ({eventsCount})
              </button>
            </div>
          )}
        </div>
        <span className="okur-block-note">
          One row is one visitor&apos;s day (rotates at midnight UTC).{" "}
          <kbd className="okur-kbd">J</kbd> <kbd className="okur-kbd">K</kbd> to move,{" "}
          <kbd className="okur-kbd">Enter</kbd> to open.
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyMascot
          size="md"
          title={
            rows.length === 0
              ? "No visitors in this window"
              : filter === "readers"
                ? "No completed article reads in this window"
                : "No visitors triggered custom events in this window"
          }
        />
      ) : (
        <div className="okur-table-wrap">
          <table className="okur-table okur-visitors">
            <thead>
              <tr>
                <th>Visitor</th>
                <th className="opt">Source</th>
                <th className="opt">Entry page</th>
                <th className="num">Pages</th>
                <th className="num opt">Read</th>
                <th className="num opt">Engaged</th>
                <th className="num">Last seen</th>
              </tr>
            </thead>
            <tbody onMouseLeave={() => setSelectedIdx(-1)}>
              {grouped.map((group) => (
                <Fragment key={group.key}>
                  <tr className="okur-group-row" data-live={group.live ? "true" : undefined}>
                    <td colSpan={7}>
                      <span className="okur-group-label">
                        {group.live && <span className="okur-live-dot" aria-hidden="true" />}
                        <span>{group.label}</span>
                        <span className="okur-group-count">{group.items.length}</span>
                      </span>
                    </td>
                  </tr>
                  {group.items.map(({ row: v, flatIdx }) => (
                    <tr
                      key={v.hash}
                      ref={(el) => {
                        rowRefs.current[flatIdx] = el;
                      }}
                      data-kb-selected={selectedIdx === flatIdx ? "true" : undefined}
                      data-clickable="true"
                      onMouseEnter={() => setSelectedIdx(flatIdx)}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("a, button")) return;
                        if (window.getSelection()?.toString()) return;
                        router.push(v.href);
                      }}
                    >
                      {v.cells}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
