// SPDX-License-Identifier: AGPL-3.0-only

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(["en"], { type: "region" });
} catch {
  regionNames = null;
}

export function formatCountryLabel(code: string): string {
  if (!code || code === "Unknown") return "Unknown";
  const upper = code.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(upper) && regionNames) {
    const resolved = regionNames.of(upper);
    if (resolved && resolved !== upper) {
      return `${resolved} (${upper})`;
    }
  }
  return upper;
}

/** Country name without the code (the flag carries it in the dashboard). */
export function countryName(code: string | null): string {
  if (!code || code === "Unknown") return "Unknown";
  const upper = code.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(upper) && regionNames) {
    const resolved = regionNames.of(upper);
    if (resolved && resolved !== upper) return resolved;
  }
  return upper;
}

export function firstParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function formatEventProps(props: Record<string, unknown> | null): string | undefined {
  if (!props) return undefined;
  const entries = Object.entries(props);
  if (entries.length === 0) return undefined;
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(", ");
}

// Days, windows and visitor names all turn at midnight UTC, so every date and time is shown in UTC.
const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
const DAY_FMT = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const LONG_DAY_FMT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

type DateInput = string | number | Date;

export function formatTime(at: DateInput): string {
  return TIME_FMT.format(new Date(at));
}

export function formatDay(at: DateInput): string {
  return DAY_FMT.format(new Date(at));
}

export function formatLongDay(at: DateInput): string {
  return LONG_DAY_FMT.format(new Date(at));
}

/** "14:05" today, "Dec 21, 14:05" on any other UTC day. */
export function formatClock(at: DateInput, nowMs: number = Date.now()): string {
  const date = new Date(at);
  const sameDay = date.toISOString().slice(0, 10) === new Date(nowMs).toISOString().slice(0, 10);
  return sameDay ? formatTime(date) : `${formatDay(date)}, ${formatTime(date)}`;
}

/** Fixed locale, so the server and the browser always write the same number. */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function countOf(value: number, one: string, more: string = `${one}s`): string {
  return `${formatNumber(value)} ${value === 1 ? one : more}`;
}

export function pct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** "up 12%", "down 4%", "no change", or nothing when there is no previous window. */
export function formatChange(now: number, before: number): string {
  if (before <= 0) return "";
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return "no change";
  return `${change > 0 ? "up" : "down"} ${formatNumber(Math.abs(change))}%`;
}

export const WINDOW_LABELS: Record<number, string> = {
  1: "24 hours",
  7: "7 days",
  30: "30 days",
  90: "90 days",
};

export function formatWindow(days: number, nowMs: number = Date.now()): string {
  if (days === 1) {
    const from = Math.floor(nowMs / 3_600_000) * 3_600_000 - 23 * 3_600_000;
    return `${formatDay(from)}, ${formatTime(from)} to ${formatDay(nowMs)}, ${formatTime(nowMs)} UTC`;
  }
  return `${formatDay(nowMs - (days - 1) * 86_400_000)} to ${formatDay(nowMs)}, UTC`;
}
