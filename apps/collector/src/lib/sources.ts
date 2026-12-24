// SPDX-License-Identifier: AGPL-3.0-only
// Canonical traffic sources: many referrer hosts and utm_source spellings
// collapse into one named source (linkedin.com, lnkd.in, utm_source=linkedin
// -> "LinkedIn"), so the Sources list counts distinct visitors per source.

export const DIRECT_SOURCE = "Direct / None";

/** What people see. Filters and exports keep the stored name. */
export const sourceLabel = (source: string): string => (source === DIRECT_SOURCE ? "Direct" : source);

/** alias (lowercase host without www./m., or utm_source value) -> source name */
const SOURCE_ALIASES: Record<string, string> = {
  "linkedin.com": "LinkedIn",
  "lnkd.in": "LinkedIn",
  linkedin: "LinkedIn",
  "news.ycombinator.com": "Hacker News",
  "hn.algolia.com": "Hacker News",
  hackernews: "Hacker News",
  hn: "Hacker News",
  "github.com": "GitHub",
  github: "GitHub",
  "t.co": "X",
  "x.com": "X",
  "twitter.com": "X",
  twitter: "X",
  x: "X",
  "reddit.com": "Reddit",
  "old.reddit.com": "Reddit",
  reddit: "Reddit",
  "bing.com": "Bing",
  "duckduckgo.com": "DuckDuckGo",
  "search.brave.com": "Brave Search",
  "ecosia.org": "Ecosia",
  "kagi.com": "Kagi",
  "chatgpt.com": "ChatGPT",
  "chat.openai.com": "ChatGPT",
  chatgpt: "ChatGPT",
  "claude.ai": "Claude",
  "perplexity.ai": "Perplexity",
  "gemini.google.com": "Gemini",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "facebook.com": "Facebook",
  "l.facebook.com": "Facebook",
  "bsky.app": "Bluesky",
  "dev.to": "DEV",
  "medium.com": "Medium",
  "hashnode.com": "Hashnode",
  "lobste.rs": "Lobsters",
  "producthunt.com": "Product Hunt",
  "npmjs.com": "npm",
  "substack.com": "Substack",
};

const ALIAS_KEYS = Object.keys(SOURCE_ALIASES);
const ALIAS_NAMES = ALIAS_KEYS.map((k) => SOURCE_ALIASES[k]!);

/**
 * SQL expression that yields the canonical source name for a pageview row.
 * `$aliasKeys` / `$aliasNames` are the 1-based parameter positions of
 * `sourceAliasParams()`. Google covers every country domain (google.de, ...).
 */
export function sourceSql(
  aliasKeysParam: number,
  aliasNamesParam: number,
  prefix = ""
): string {
  const refCol = `${prefix}referrer_host`;
  const utmCol = `${prefix}utm_source`;
  const raw = `lower(regexp_replace(COALESCE(NULLIF(${refCol}, ''), NULLIF(${utmCol}, '')), '^(www|m|l|lm)\\.', ''))`;
  return `CASE
    WHEN COALESCE(NULLIF(${refCol}, ''), NULLIF(${utmCol}, '')) IS NULL THEN '${DIRECT_SOURCE}'
    WHEN ${raw} ~ '^google(\\.[a-z]{2,3}){1,2}$' OR ${raw} = 'google' THEN 'Google'
    ELSE COALESCE(
      (SELECT a.name FROM unnest($${aliasKeysParam}::text[], $${aliasNamesParam}::text[]) AS a(alias, name) WHERE a.alias = ${raw} LIMIT 1),
      ${raw}
    )
  END`;
}

export function sourceAliasParams(): [string[], string[]] {
  return [ALIAS_KEYS, ALIAS_NAMES];
}

/** Same mapping in TS, for single rows (visitor timeline). */
export function canonicalSource(referrerHost: string | null, utmSource: string | null): string {
  const rawInput = (referrerHost || utmSource || "").trim();
  if (!rawInput) return DIRECT_SOURCE;
  const raw = rawInput.toLowerCase().replace(/^(www|m|l|lm)\./, "");
  if (/^google(\.[a-z]{2,3}){1,2}$/.test(raw) || raw === "google") return "Google";
  return SOURCE_ALIASES[raw] ?? raw;
}
