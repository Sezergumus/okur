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

const TIME_FMT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const DAY_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_DAY_FMT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatTime(iso: string): string {
  return TIME_FMT.format(new Date(iso));
}

export function formatDay(iso: string): string {
  return DAY_FMT.format(new Date(iso));
}

export function formatLongDay(iso: string): string {
  return LONG_DAY_FMT.format(new Date(iso));
}
