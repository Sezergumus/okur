// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyMascot } from "./EmptyMascot";

type VisitorFilter = "all" | "readers" | "events";

export interface RenderedVisitorRow {
  hash: string;
  reads: number;
  events: number;
  href: string;
  cells: React.ReactNode;
}

interface VisitorsTableProps {
  rows: RenderedVisitorRow[];
}

export function VisitorsTable({ rows }: VisitorsTableProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<VisitorFilter>("all");
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const rowRefs = useRef<Array<HTMLTableRowElement | null>>([]);
  const kbNavRef = useRef(false);

  const filtered = useMemo(() => {
    if (filter === "readers") return rows.filter((v) => v.reads > 0);
    if (filter === "events") return rows.filter((v) => v.events > 0);
    return rows;
  }, [rows, filter]);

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
            <tbody>
              {filtered.map((v, idx) => (
                <tr
                  key={v.hash}
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  data-kb-selected={selectedIdx === idx ? "true" : undefined}
                  onMouseEnter={() => setSelectedIdx(idx)}
                >
                  {v.cells}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
