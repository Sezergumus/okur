// SPDX-License-Identifier: AGPL-3.0-only
import { DEFAULT_READING_WPM } from "./reading";

export const MIN_READING_WPM = 80;
export const MAX_READING_WPM = 600;
export const MAX_SITE_SECTIONS = 12;
export const MAX_ARTICLE_PREFIXES = 12;

export interface SiteSectionConfig {
  id: string;
  label: string;
  prefix: string;
  isArticle?: boolean;
}

export interface SiteConfig {
  readingWpm: number;
  sections: SiteSectionConfig[];
  articlePrefixes: string[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  readingWpm: DEFAULT_READING_WPM,
  sections: [],
  articlePrefixes: [],
};

const SECTION_ID_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const RESERVED_SECTION_IDS = new Set(["all", "other"]);

export function clampReadingWpm(raw: unknown): number {
  const n = typeof raw === "string" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isFinite(n)) {
    return DEFAULT_READING_WPM;
  }
  return Math.round(Math.min(MAX_READING_WPM, Math.max(MIN_READING_WPM, n)));
}

export function normalizePathPrefix(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value || value.length > 128) return null;
  if (/[\s?#\x00-\x1f]/.test(value)) return null;
  if (!value.startsWith("/")) {
    value = `/${value}`;
  }
  value = value.replace(/\/{2,}/g, "/");
  if (value.length > 1 && value.endsWith("/")) {
    value = value.slice(0, -1);
  }
  return value;
}

export function normalizeSectionId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (!SECTION_ID_RE.test(value) || RESERVED_SECTION_IDS.has(value)) {
    return null;
  }
  return value;
}

export function parseSiteConfig(raw: unknown): SiteConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { readingWpm: DEFAULT_READING_WPM, sections: [], articlePrefixes: [] };
  }

  const obj = raw as Record<string, unknown>;
  const readingWpm = clampReadingWpm(obj.readingWpm);

  const sections: SiteSectionConfig[] = [];
  const seenSectionIds = new Set<string>();
  if (Array.isArray(obj.sections)) {
    for (const item of obj.sections) {
      if (sections.length >= MAX_SITE_SECTIONS) break;
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const id = normalizeSectionId(rec.id);
      const prefix = normalizePathPrefix(rec.prefix);
      if (!id || !prefix || seenSectionIds.has(id)) continue;
      const rawLabel = typeof rec.label === "string" ? rec.label.trim().slice(0, 40) : "";
      const label = rawLabel || id.charAt(0).toUpperCase() + id.slice(1);
      seenSectionIds.add(id);
      sections.push({
        id,
        label,
        prefix,
        ...(rec.isArticle === true ? { isArticle: true } : {}),
      });
    }
  }

  const articlePrefixes: string[] = [];
  const seenPrefixes = new Set<string>();
  if (Array.isArray(obj.articlePrefixes)) {
    for (const rawPrefix of obj.articlePrefixes) {
      if (articlePrefixes.length >= MAX_ARTICLE_PREFIXES) break;
      const prefix = normalizePathPrefix(rawPrefix);
      if (!prefix || seenPrefixes.has(prefix)) continue;
      seenPrefixes.add(prefix);
      articlePrefixes.push(prefix);
    }
  }

  return { readingWpm, sections, articlePrefixes };
}

export function normalizeSectionFilter(
  raw: string | undefined,
  sections: SiteSectionConfig[] = []
): string {
  if (!raw || sections.length === 0) return "all";
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned === "all") return "all";
  if (cleaned === "other") return "other";
  if (sections.some((sec) => sec.id === cleaned)) return cleaned;
  return "all";
}

export function getSiteSectionOptions(
  sections: SiteSectionConfig[]
): Array<{ value: string; label: string }> {
  if (sections.length === 0) return [];
  return [
    { value: "all", label: "All" },
    ...sections.map((sec) => ({ value: sec.id, label: sec.label })),
    { value: "other", label: "Other" },
  ];
}

export function getArticlePrefixes(config: SiteConfig): string[] {
  const combined: string[] = [];
  const seen = new Set<string>();
  for (const prefix of config.articlePrefixes) {
    if (!seen.has(prefix)) {
      seen.add(prefix);
      combined.push(prefix);
    }
  }
  for (const sec of config.sections) {
    if (sec.isArticle && !seen.has(sec.prefix)) {
      seen.add(sec.prefix);
      combined.push(sec.prefix);
    }
  }
  return combined;
}

export function matchesPathPrefix(path: string, prefix: string): boolean {
  if (prefix === "/") return path === "/";
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function isArticlePath(path: string, config: SiteConfig): boolean {
  const prefixes = getArticlePrefixes(config);
  return prefixes.some((prefix) => matchesPathPrefix(path, prefix));
}

export function escapeSqlLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function buildSinglePrefixSql(
  pathPrefix: string,
  params: unknown[],
  col: string
): string {
  if (pathPrefix === "/") {
    params.push("/");
    return `${col} = $${params.length}`;
  }
  params.push(pathPrefix);
  const exactIdx = params.length;
  params.push(`${escapeSqlLike(pathPrefix)}/%`);
  const likeIdx = params.length;
  return `(${col} = $${exactIdx} OR ${col} LIKE $${likeIdx} ESCAPE '\\')`;
}

export function buildSectionFilterSql(
  sectionId: string,
  sections: SiteSectionConfig[],
  params: unknown[],
  prefix = ""
): string {
  const normalized = normalizeSectionFilter(sectionId, sections);
  if (normalized === "all") return "";

  const col = `${prefix}path`;
  if (normalized === "other") {
    const clauses = sections.map((sec) => buildSinglePrefixSql(sec.prefix, params, col));
    return `AND NOT (${clauses.join(" OR ")})`;
  }

  const target = sections.find((sec) => sec.id === normalized);
  if (!target) return "";
  return `AND ${buildSinglePrefixSql(target.prefix, params, col)}`;
}

export function buildArticlePredicateSql(
  config: SiteConfig,
  params: unknown[],
  prefix = ""
): string {
  const col = `${prefix}path`;
  const clauses: string[] = [`(${prefix}words IS NOT NULL AND ${prefix}words > 0)`];
  for (const pathPrefix of getArticlePrefixes(config)) {
    clauses.push(buildSinglePrefixSql(pathPrefix, params, col));
  }
  return `(${clauses.join(" OR ")})`;
}

const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const SITE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;

export function normalizeDomainEntry(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim().toLowerCase();
  if (!value || value.length > 253) return null;

  // Strip optional protocol, path, query, fragment, and port if pasted as URL.
  if (value.includes("://")) {
    try {
      const parsed = new URL(value);
      value = parsed.hostname.toLowerCase();
    } catch {
      return null;
    }
  } else {
    value = value.split(/[/?#]/)[0] ?? "";
    if (!value.startsWith("[")) {
      value = value.replace(/:\d+$/, "");
    }
  }

  value = value.replace(/\.$/, "");
  if (!value) return null;

  if (value === "localhost" || value === "127.0.0.1" || value === "::1" || value === "[::1]") {
    return value === "[::1]" ? "::1" : value;
  }

  if (IPV4_RE.test(value)) {
    const octets = value.split(".").map((n) => Number.parseInt(n, 10));
    return octets.every((o) => o >= 0 && o <= 255) ? value : null;
  }

  let isWildcard = false;
  let hostPart = value;
  if (value.startsWith("*.")) {
    isWildcard = true;
    hostPart = value.slice(2);
  }

  const labels = hostPart.split(".");
  if (labels.length < 2) return null;
  if (!labels.every((label) => DOMAIN_LABEL_RE.test(label))) return null;

  return isWildcard ? `*.${hostPart}` : hostPart;
}

export interface ValidatedSiteInput {
  id: string;
  name: string;
  domains: string[];
  config: SiteConfig;
}

export type ValidateSiteResult =
  | { ok: true; site: ValidatedSiteInput }
  | { ok: false; error: string };

export function validateSiteInput(raw: {
  id?: unknown;
  name?: unknown;
  domains?: unknown;
  config?: unknown;
  readingWpm?: unknown;
  sections?: unknown;
  articlePrefixes?: unknown;
}): ValidateSiteResult {
  const id = typeof raw.id === "string" ? raw.id.trim().toLowerCase() : "";
  if (!SITE_SLUG_RE.test(id)) {
    return {
      ok: false,
      error: "Site ID must be 1 to 64 lowercase letters, digits, hyphens, or underscores.",
    };
  }

  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 120) : "";
  if (!name) {
    return { ok: false, error: "Site name is required." };
  }

  const rawDomains = Array.isArray(raw.domains)
    ? raw.domains
    : typeof raw.domains === "string"
      ? raw.domains.split(/[\s,]+/).filter(Boolean)
      : [];

  if (rawDomains.length === 0) {
    return { ok: false, error: "At least one allowed domain is required." };
  }
  if (rawDomains.length > 50) {
    return { ok: false, error: "At most 50 allowed domains can be configured per site." };
  }

  const domains: string[] = [];
  const seenDomains = new Set<string>();
  for (const entry of rawDomains) {
    const normalized = normalizeDomainEntry(entry);
    if (!normalized) {
      return {
        ok: false,
        error: `Invalid domain "${String(entry)}". Use hostnames like example.com, *.example.com, or localhost.`,
      };
    }
    if (!seenDomains.has(normalized)) {
      seenDomains.add(normalized);
      domains.push(normalized);
    }
  }

  const configSource =
    raw.config && typeof raw.config === "object" && !Array.isArray(raw.config)
      ? (raw.config as Record<string, unknown>)
      : {
          readingWpm: raw.readingWpm,
          sections: raw.sections,
          articlePrefixes: raw.articlePrefixes,
        };

  const config = parseSiteConfig(configSource);
  return {
    ok: true,
    site: { id, name, domains, config },
  };
}
