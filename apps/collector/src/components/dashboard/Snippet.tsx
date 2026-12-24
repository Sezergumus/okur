// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRef, useState } from "react";

export type SnippetKind = "html" | "next" | "npm" | "article";

export const SNIPPETS: Array<{ kind: SnippetKind; label: string; goes: string }> = [
  { kind: "html", label: "HTML or Astro", goes: "In the head of every page" },
  { kind: "next", label: "Next.js", goes: "app/layout.tsx" },
  { kind: "npm", label: "npm package", goes: "Terminal, then your client entry" },
  { kind: "article", label: "Mark up an article", goes: "Your article template" },
];

/** "stats.example.com" or a full address, as the base URL of the collector. */
export function collectorBase(host: string): string {
  const raw = host.trim().replace(/\/+$/, "");
  if (!raw) return "https://analytics.example.com";
  if (/^https?:\/\//.test(raw)) return raw;
  return `${/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(raw) ? "http" : "https"}://${raw}`;
}

export function snippetText(kind: SnippetKind, siteId: string, base: string): string {
  switch (kind) {
    case "html":
      return `<script\n  defer\n  src="${base}/okur.js"\n  data-site="${siteId}"\n></script>`;
    case "next":
      return `import Script from "next/script";\n\n<Script\n  src="${base}/okur.js"\n  data-site="${siteId}"\n  strategy="afterInteractive"\n/>`;
    case "npm":
      return `npm install okur\n\n// In your client entry:\nimport { initOkur } from "okur";\n\ninitOkur({\n  site: "${siteId}",\n  endpoint: "${base}/api/e",\n});`;
    case "article":
      return `<article data-okur-article>\n  <section>\n    <h2 id="introduction">Introduction</h2>\n    <p>...</p>\n  </section>\n  <div data-okur-end aria-hidden="true"></div>\n</article>`;
  }
}

// One pass, first match wins. Yellow stays out of the colours: here it means "read".
const TOKENS =
  /("[^"\n]*")|(^\/\/.*$)|(<\/?[A-Za-z]\w*|\/?>)|\b(npm install|import|from)\b|\b(initOkur)\b|([\w-]+(?==)|\bdata-[\w-]+|\bdefer\b|\b(?:site|endpoint)(?=:))|([{}()=;:,]+)/gm;
const TONES = ["str", "note", "tag", "tag", "fn", "attr", "dim"];

function paint(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(TOKENS)) {
    if (match.index > at) out.push(text.slice(at, match.index));
    const tone = TONES[match.slice(1).findIndex((part) => part !== undefined)];
    out.push(
      <span key={match.index} className={`c-${tone}`}>
        {match[0]}
      </span>
    );
    at = match.index + match[0].length;
  }
  out.push(text.slice(at));
  return out;
}

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef(0);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("done");
        } catch {
          setState("failed");
        }
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setState("idle"), 1600);
      }}
    >
      <span aria-live="polite">
        {state === "done" ? "Copied" : state === "failed" ? "Select it by hand" : "Copy"}
      </span>
    </button>
  );
}

export function CodeBlock({ goes, text, plain = false }: { goes: string; text: string; plain?: boolean }) {
  return (
    <div className="code">
      <div className="file">
        <span>{goes}</span>
        <CopyButton text={text} />
      </div>
      <pre tabIndex={0}>
        <code>{plain ? text : paint(text)}</code>
      </pre>
    </div>
  );
}
