// SPDX-License-Identifier: AGPL-3.0-only
// Zero-dependency YAML/JSON config parser for okur.yml (GitOps & Docker site sync).
import { validateSiteInput, type ValidatedSiteInput } from "./site-config";

interface RawLine {
  lineNo: number;
  indent: number;
  text: string;
}

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && line[i - 1] !== "\\") {
      inDouble = !inDouble;
    } else if (ch === "#" && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(line[i - 1] ?? "")) {
        return line.slice(0, i);
      }
    }
  }
  return line;
}

function parseScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "null" || trimmed === "~") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;

  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    const items: unknown[] = [];
    let current = "";
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i]!;
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle && inner[i - 1] !== "\\") inDouble = !inDouble;
      if (ch === "," && !inSingle && !inDouble) {
        items.push(parseScalar(current));
        current = "";
      } else {
        current += ch;
      }
    }
    if (current.trim().length > 0) {
      items.push(parseScalar(current));
    }
    return items;
  }

  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }

  return trimmed;
}

function splitKeyValue(text: string): { key: string; value: string } | null {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && text[i - 1] !== "\\") inDouble = !inDouble;
    else if (ch === ":" && !inSingle && !inDouble) {
      const next = text[i + 1];
      if (next === undefined || next === " " || next === "\t") {
        const key = text.slice(0, i).trim().replace(/^["']|["']$/g, "");
        const value = text.slice(i + 1).trim();
        return key ? { key, value } : null;
      }
    }
  }
  return null;
}

function tokenizeLines(source: string): RawLine[] {
  const out: RawLine[] = [];
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const cleaned = stripInlineComment(lines[i] ?? "").replace(/\s+$/, "");
    if (!cleaned.trim() || cleaned.trim() === "---" || cleaned.trim() === "...") {
      continue;
    }
    if (/^\t/.test(cleaned)) {
      throw new Error(`Line ${i + 1}: tabs are not allowed for YAML indentation; use spaces.`);
    }
    const indent = cleaned.length - cleaned.trimStart().length;
    out.push({ lineNo: i + 1, indent, text: cleaned.trimStart() });
  }
  return out;
}

function parseBlock(lines: RawLine[], startIndex: number, minIndent: number): { value: unknown; nextIndex: number } {
  const first = lines[startIndex];
  if (!first || first.indent < minIndent) {
    return { value: null, nextIndex: startIndex };
  }
  if (first.text === "-" || first.text.startsWith("- ")) {
    return parseSequence(lines, startIndex, first.indent);
  }
  return parseMapping(lines, startIndex, first.indent);
}

function parseSequence(lines: RawLine[], startIndex: number, seqIndent: number): { value: unknown[]; nextIndex: number } {
  const result: unknown[] = [];
  let idx = startIndex;

  while (idx < lines.length) {
    const line = lines[idx]!;
    if (line.indent < seqIndent) break;
    if (line.indent > seqIndent) {
      throw new Error(`Line ${line.lineNo}: unexpected indentation inside list.`);
    }
    if (line.text !== "-" && !line.text.startsWith("- ")) break;

    const rest = line.text === "-" ? "" : line.text.slice(2).trimStart();
    const itemIndent = line.indent + 2;
    idx += 1;

    if (!rest) {
      const next = lines[idx];
      if (!next || next.indent <= seqIndent) {
        result.push(null);
      } else {
        const parsed = parseBlock(lines, idx, next.indent);
        result.push(parsed.value);
        idx = parsed.nextIndex;
      }
      continue;
    }

    const kv = splitKeyValue(rest);
    if (kv) {
      const obj: Record<string, unknown> = {};
      if (kv.value === "") {
        const next = lines[idx];
        if (next && next.indent >= itemIndent) {
          const nested = parseBlock(lines, idx, next.indent);
          obj[kv.key] = nested.value;
          idx = nested.nextIndex;
        } else {
          obj[kv.key] = null;
        }
      } else {
        obj[kv.key] = parseScalar(kv.value);
      }

      const next = lines[idx];
      if (next && next.indent >= itemIndent) {
        const more = parseMapping(lines, idx, next.indent);
        Object.assign(obj, more.value);
        idx = more.nextIndex;
      }
      result.push(obj);
    } else {
      result.push(parseScalar(rest));
    }
  }

  return { value: result, nextIndex: idx };
}

function parseMapping(
  lines: RawLine[],
  startIndex: number,
  mapIndent: number
): { value: Record<string, unknown>; nextIndex: number } {
  const result: Record<string, unknown> = {};
  let idx = startIndex;

  while (idx < lines.length) {
    const line = lines[idx]!;
    if (line.indent < mapIndent) break;
    if (line.indent > mapIndent) {
      throw new Error(`Line ${line.lineNo}: unexpected indentation.`);
    }
    if (line.text === "-" || line.text.startsWith("- ")) break;

    const kv = splitKeyValue(line.text);
    if (!kv) {
      throw new Error(`Line ${line.lineNo}: expected "key: value".`);
    }
    idx += 1;

    if (kv.value !== "") {
      result[kv.key] = parseScalar(kv.value);
    } else {
      const next = lines[idx];
      if (!next || next.indent < mapIndent || (next.indent === mapIndent && !(next.text === "-" || next.text.startsWith("- ")))) {
        result[kv.key] = null;
      } else {
        const nested = parseBlock(lines, idx, next.indent);
        result[kv.key] = nested.value;
        idx = nested.nextIndex;
      }
    }
  }

  return { value: result, nextIndex: idx };
}

export type ParseOkurConfigResult =
  | { ok: true; sites: ValidatedSiteInput[] }
  | { ok: false; errors: string[] };

export function parseOkurYaml(source: string): ParseOkurConfigResult {
  const trimmed = source.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { ok: false, errors: ["Configuration file is empty."] };
  }

  let parsed: unknown;
  try {
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      parsed = JSON.parse(trimmed);
    } else {
      const lines = tokenizeLines(source);
      if (lines.length === 0) {
        return { ok: false, errors: ["Configuration file contains no entries."] };
      }
      parsed = parseBlock(lines, 0, lines[0]!.indent).value;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to parse configuration file.";
    return { ok: false, errors: [msg] };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, errors: ['Expected top-level object with a "sites" list.'] };
  }

  const rawSites = (parsed as Record<string, unknown>).sites;
  if (!Array.isArray(rawSites)) {
    return { ok: false, errors: ['Top-level "sites" must be a list of site definitions.'] };
  }

  const errors: string[] = [];
  const sites: ValidatedSiteInput[] = [];
  const seenIds = new Set<string>();

  rawSites.forEach((entry, idx) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push(`sites[${idx}]: expected an object.`);
      return;
    }
    const rec = entry as Record<string, unknown>;
    const validation = validateSiteInput({
      id: rec.id,
      name: rec.name,
      domains: rec.domains,
      config: rec.config,
      readingWpm: rec.readingWpm,
      sections: rec.sections,
      articlePrefixes: rec.articlePrefixes,
    });
    if (!validation.ok) {
      errors.push(`sites[${idx}]: ${validation.error}`);
      return;
    }
    if (seenIds.has(validation.site.id)) {
      errors.push(`sites[${idx}]: duplicate site id "${validation.site.id}".`);
      return;
    }
    seenIds.add(validation.site.id);
    sites.push(validation.site);
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, sites };
}
