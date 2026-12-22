// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Download } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { DayWindow, PathSectionFilter, SiteSectionConfig } from "@/db/dashboard";
import { getSiteSectionOptions } from "@/lib/site-config";

const DAY_OPTIONS: Array<{ value: DayWindow; label: string }> = [
  { value: 1, label: "24h" },
  { value: 7, label: "7d" },
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
];

const SHORT_UTC_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatUtcRange(days: DayWindow): string {
  if (days === 1) return "Last 24h · UTC";
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86_400_000);
  return `${SHORT_UTC_FMT.format(start)} – ${SHORT_UTC_FMT.format(end)} · UTC`;
}

interface PageToolbarProps {
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  days?: DayWindow;
  section?: PathSectionFilter;
  sections?: SiteSectionConfig[];
  showSection?: boolean;
  showDays?: boolean;
  activeReaders?: number;
  exportKind?: "overview" | "articles" | "visitors";
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onSelect: (v: T) => void;
}) {
  return (
    <div className="okur-segmented" role="group" aria-label={label}>
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          aria-pressed={opt.value === value}
          onClick={() => onSelect(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function PageToolbar({
  title,
  eyebrow,
  days = 30,
  section = "all",
  sections = [],
  showSection = false,
  showDays = true,
  activeReaders,
  exportKind,
}: PageToolbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const sectionOptions = getSiteSectionOptions(sections);
  const canShowSection = showSection && sectionOptions.length > 0;

  const [optDays, setOptDays] = useState<DayWindow>(days);
  const [optSection, setOptSection] = useState<PathSectionFilter>(section);
  const [rangeLabel, setRangeLabel] = useState<string>("");

  useEffect(() => {
    setOptDays(days);
  }, [days]);

  useEffect(() => {
    setOptSection(section);
  }, [section]);

  useEffect(() => {
    setRangeLabel(formatUtcRange(optDays));
  }, [optDays]);

  const navigate = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    startTransition(() => {
      router.push(`${pathname}?${next.toString()}`);
    });
  };

  const buildExportHref = (format: "csv" | "json") => {
    const next = new URLSearchParams(params.toString());
    next.set("kind", exportKind ?? "overview");
    next.set("format", format);
    return `/api/dashboard/export?${next.toString()}`;
  };

  return (
    <header className="okur-toolbar" data-pending={isPending ? "true" : undefined}>
      <div className="okur-toolbar-title">
        {(eyebrow || showDays || activeReaders !== undefined) && (
          <div className="okur-eyebrow-row">
            {eyebrow && <span className="okur-eyebrow">{eyebrow}</span>}
            {showDays && rangeLabel && (
              <span className="okur-eyebrow okur-eyebrow-range">{rangeLabel}</span>
            )}
            {activeReaders !== undefined && (
              <span
                className="okur-live-pill"
                data-live={activeReaders > 0 ? "true" : "false"}
                title="Distinct visitors active within the last 5 minutes"
              >
                <span className="okur-live-dot" aria-hidden="true" />
                {activeReaders > 0 ? `${activeReaders} reading now` : "Quiet right now"}
              </span>
            )}
            {isPending && (
              <span className="okur-pending-badge" aria-live="polite">
                <span className="okur-spinner" aria-hidden="true" />
                Updating
              </span>
            )}
          </div>
        )}
        <h1 className="okur-page-heading">{title}</h1>
      </div>

      {(canShowSection || showDays || exportKind) && (
        <div className="okur-toolbar-controls">
          {canShowSection && (
            <Segmented
              label="Site area"
              options={sectionOptions}
              value={optSection}
              onSelect={(v) => {
                setOptSection(v);
                navigate("section", v === "all" ? null : v);
              }}
            />
          )}
          {showDays && (
            <Segmented
              label="Date range"
              options={DAY_OPTIONS}
              value={optDays}
              onSelect={(v) => {
                setOptDays(v);
                navigate("days", String(v));
              }}
            />
          )}
          {exportKind && (
            <div className="okur-export-group" role="group" aria-label="Export data">
              <a href={buildExportHref("csv")} className="okur-btn okur-btn-compact" download>
                <Download size={12} aria-hidden="true" />
                CSV
              </a>
              <a href={buildExportHref("json")} className="okur-btn okur-btn-compact" download>
                JSON
              </a>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
