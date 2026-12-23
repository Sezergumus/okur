// SPDX-License-Identifier: AGPL-3.0-only
import type { IncomingSection } from "./reading";

export const MAX_PAYLOAD_BYTES = 32_768;
const MAX_PROPS_BYTES = 2_048;
const MAX_SECTIONS = 80;
const MAX_WORDS = 200_000;
const MAX_ENGAGED_MS = 86_400_000;

export const SITE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT_NAME_RE = /^[a-zA-Z0-9._:-]{1,64}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const SECTION_ID_RE = /^[^\s]{1,128}$/;
const LOCALHOST_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export interface ValidPageviewPayload {
  type: "pv";
  siteId: string;
  id: string;
  path: string;
  title: string | null;
  referrerHost: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  words: number | null;
}

export interface ValidEngagementPayload {
  type: "eng";
  siteId: string;
  id: string;
  engagedMs: number;
  maxScroll: number;
  reachedEnd: boolean;
  words?: number;
  sections?: IncomingSection[];
}

export interface ValidEventPayload {
  type: "ev";
  siteId: string;
  pageviewId: string | null;
  name: string;
  props: Record<string, string | number | boolean>;
}

export type ValidCollectorPayload =
  | ValidPageviewPayload
  | ValidEngagementPayload
  | ValidEventPayload;

export type ValidationResult =
  | { ok: true; payload: ValidCollectorPayload }
  | { ok: false; status: 400 | 413; error: string };

export function parseOriginHost(originHeader: string | null): string | null {
  if (!originHeader) return null;
  try {
    const url = new URL(originHeader);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    if (url.username || url.password) {
      return null;
    }
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isLocalhostHost(host: string | null): boolean {
  if (!host) return false;
  return LOCALHOST_HOSTS.has(host.toLowerCase());
}

export function isLocalhostOriginEnvEnabled(): boolean {
  return process.env.ALLOW_LOCALHOST_ORIGIN === "1" && process.env.VERCEL_ENV !== "production";
}

export function isOriginAllowed(
  originHost: string | null,
  allowedDomains: readonly string[],
  options: { allowLocalhost?: boolean } = {}
): boolean {
  if (!originHost) return false;
  const normalized = originHost.toLowerCase();

  if (options.allowLocalhost && isLocalhostHost(normalized)) {
    return true;
  }

  return allowedDomains.some((rawDomain) => {
    const domain = rawDomain.trim().toLowerCase();
    if (!domain) return false;
    if (domain.startsWith("*.")) {
      const base = domain.slice(2);
      // Wildcards must have at least two DNS labels (e.g. *.example.com) and match a subdomain.
      if (!base.includes(".")) return false;
      const suffix = `.${base}`;
      return normalized.length > suffix.length && normalized.endsWith(suffix);
    }
    return domain === normalized;
  });
}

export function parseReferrerHost(
  rawReferrer: unknown,
  currentHost: string | null
): string | null {
  if (typeof rawReferrer !== "string" || !rawReferrer.trim()) {
    return null;
  }
  try {
    const url = new URL(rawReferrer.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host.length > 255) return null;
    const normalizedCurrent = currentHost ? currentHost.toLowerCase().replace(/^www\./, "") : null;
    if (normalizedCurrent && host === normalizedCurrent) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function normalizePath(rawPath: unknown): string | null {
  if (typeof rawPath !== "string") return null;
  const trimmed = toStorableText(rawPath, rawPath.length);
  if (!trimmed.startsWith("/") || trimmed.length > 512) return null;
  // Strip any accidental query string or fragment.
  const withoutQuery = trimmed.split(/[?#]/)[0] ?? "/";
  if (!withoutQuery.startsWith("/")) return null;
  // Collapse trailing slash except root "/".
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

/**
 * Truncates text and removes what PostgreSQL text/jsonb columns reject: NUL and
 * other control characters, and surrogates left unpaired by truncation.
 */
function toStorableText(value: string, maxLen: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, maxLen)
    .replace(/\p{Surrogate}/gu, "");
}

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  return toStorableText(value, maxLen) || null;
}

function parseNonNegInt(value: unknown, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    return null;
  }
  if (value < 0 || value > max) return null;
  return value;
}

export function parseCountryHeader(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const upper = headerValue.trim().toUpperCase();
  // Cloudflare sends "XX" when the country is unknown.
  return COUNTRY_RE.test(upper) && upper !== "XX" ? upper : null;
}

/** Reads a request body, returning null as soon as it exceeds maxBytes. */
export async function readBodyLimited(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "0.0.0.0";
}

export function parseCollectorPayload(
  rawBody: string,
  originHost: string | null
): ValidationResult {
  const byteLength = Buffer.byteLength(rawBody, "utf8");
  if (byteLength === 0) {
    return { ok: false, status: 400, error: "empty_body" };
  }
  if (byteLength > MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: "payload_too_large" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { ok: false, status: 400, error: "invalid_json" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: "invalid_shape" };
  }

  const obj = parsed as Record<string, unknown>;
  const type = obj.t;
  const siteId = typeof obj.s === "string" ? obj.s.trim() : "";
  if (!SITE_ID_RE.test(siteId)) {
    return { ok: false, status: 400, error: "invalid_site_id" };
  }

  if (type === "pv") {
    const id = typeof obj.id === "string" ? obj.id.trim().toLowerCase() : "";
    if (!UUID_RE.test(id)) {
      return { ok: false, status: 400, error: "invalid_pageview_id" };
    }
    const path = normalizePath(obj.p);
    if (!path) {
      return { ok: false, status: 400, error: "invalid_path" };
    }
    let words: number | null = null;
    if (obj.w !== undefined && obj.w !== null) {
      const parsedWords = parseNonNegInt(obj.w, MAX_WORDS);
      if (parsedWords === null) {
        return { ok: false, status: 400, error: "invalid_words" };
      }
      words = parsedWords;
    }

    return {
      ok: true,
      payload: {
        type: "pv",
        siteId,
        id,
        path,
        title: cleanOptionalText(obj.ti, 160),
        referrerHost: parseReferrerHost(obj.r, originHost),
        utmSource: cleanOptionalText(obj.us, 128),
        utmMedium: cleanOptionalText(obj.um, 128),
        utmCampaign: cleanOptionalText(obj.uc, 128),
        words,
      },
    };
  }

  if (type === "eng") {
    const id = typeof obj.id === "string" ? obj.id.trim().toLowerCase() : "";
    if (!UUID_RE.test(id)) {
      return { ok: false, status: 400, error: "invalid_pageview_id" };
    }
    const engagedMs = parseNonNegInt(obj.em, MAX_ENGAGED_MS);
    if (engagedMs === null) {
      return { ok: false, status: 400, error: "invalid_engaged_ms" };
    }
    const maxScroll = parseNonNegInt(obj.ms, 100);
    if (maxScroll === null) {
      return { ok: false, status: 400, error: "invalid_max_scroll" };
    }
    if (typeof obj.re !== "boolean") {
      return { ok: false, status: 400, error: "invalid_reached_end" };
    }

    let words: number | undefined;
    if (obj.w !== undefined && obj.w !== null) {
      const parsedWords = parseNonNegInt(obj.w, MAX_WORDS);
      if (parsedWords === null) {
        return { ok: false, status: 400, error: "invalid_words" };
      }
      words = parsedWords;
    }

    let sections: IncomingSection[] | undefined;
    if (obj.sec !== undefined) {
      if (!Array.isArray(obj.sec)) {
        return { ok: false, status: 400, error: "invalid_sections" };
      }
      sections = [];
      // Extra or unusable sections are skipped so the article still counts as read.
      for (let i = 0; i < Math.min(obj.sec.length, MAX_SECTIONS); i += 1) {
        const tuple = obj.sec[i];
        if (!Array.isArray(tuple) || tuple.length < 2 || tuple.length > 4) {
          return { ok: false, status: 400, error: "invalid_section_tuple" };
        }
        const [secId, secMs, secTitle, secWords] = tuple as [unknown, unknown, unknown, unknown];
        if (
          typeof secId !== "string" ||
          !SECTION_ID_RE.test(secId) ||
          secId === "__proto__" ||
          toStorableText(secId, 128) !== secId
        ) {
          continue;
        }
        const parsedMs = parseNonNegInt(secMs, MAX_ENGAGED_MS);
        if (parsedMs === null) {
          return { ok: false, status: 400, error: "invalid_section_ms" };
        }
        const title = cleanOptionalText(secTitle, 120) ?? undefined;
        let parsedSecWords: number | undefined;
        if (secWords !== undefined && secWords !== null) {
          const pw = parseNonNegInt(secWords, MAX_WORDS);
          if (pw === null) {
            return { ok: false, status: 400, error: "invalid_section_words" };
          }
          if (pw > 0) parsedSecWords = pw;
        }
        sections.push({
          id: secId,
          ms: parsedMs,
          title,
          ...(parsedSecWords ? { words: parsedSecWords } : {}),
          order: i,
        });
      }
    }

    return {
      ok: true,
      payload: {
        type: "eng",
        siteId,
        id,
        engagedMs,
        maxScroll,
        reachedEnd: obj.re,
        words,
        sections,
      },
    };
  }

  if (type === "ev") {
    const name = typeof obj.n === "string" ? obj.n.trim() : "";
    if (!EVENT_NAME_RE.test(name)) {
      return { ok: false, status: 400, error: "invalid_event_name" };
    }
    let pageviewId: string | null = null;
    if (typeof obj.id === "string" && obj.id.trim().length > 0) {
      const candidate = obj.id.trim().toLowerCase();
      if (!UUID_RE.test(candidate)) {
        return { ok: false, status: 400, error: "invalid_pageview_id" };
      }
      pageviewId = candidate;
    }

    const props: Record<string, string | number | boolean> = {};
    if (obj.pr !== undefined && obj.pr !== null) {
      if (typeof obj.pr !== "object" || Array.isArray(obj.pr)) {
        return { ok: false, status: 400, error: "invalid_event_props" };
      }
      const entries = Object.entries(obj.pr as Record<string, unknown>);
      if (entries.length > 20) {
        return { ok: false, status: 400, error: "too_many_event_props" };
      }
      for (const [rawKey, v] of entries) {
        const k = toStorableText(rawKey, rawKey.length);
        if (!k || k.length > 64) {
          return { ok: false, status: 400, error: "invalid_prop_key" };
        }
        if (typeof v === "string") {
          props[k] = toStorableText(v, 256);
        } else if (typeof v === "number" && Number.isFinite(v)) {
          props[k] = v;
        } else if (typeof v === "boolean") {
          props[k] = v;
        } else {
          return { ok: false, status: 400, error: "invalid_prop_value" };
        }
      }
      if (Buffer.byteLength(JSON.stringify(props), "utf8") > MAX_PROPS_BYTES) {
        return { ok: false, status: 413, error: "event_props_too_large" };
      }
    }

    return {
      ok: true,
      payload: {
        type: "ev",
        siteId,
        pageviewId,
        name,
        props,
      },
    };
  }

  return { ok: false, status: 400, error: "unknown_event_type" };
}
