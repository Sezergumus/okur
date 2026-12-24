// SPDX-License-Identifier: AGPL-3.0-only
// Small pieces shared by every page. None of them needs the browser.
import type { ReadingOutcomeLabel } from "@/db/dashboard";
import { pct } from "@/lib/format";

/** r: read to the end, s: skimmed, l: left early, p: page without an ending, o: still open. */
export type Mark = "r" | "s" | "l" | "p" | "o";

export function markOf(outcome: ReadingOutcomeLabel | null, open = false): Mark {
  if (open) return "o";
  return outcome === "read" ? "r" : outcome === "skim" ? "s" : outcome === "left_early" ? "l" : "p";
}

export function Swatch({ mark }: { mark: Mark }) {
  return <i className={`sw ${mark}`} aria-hidden="true" />;
}

export interface Outcomes {
  reads: number;
  skims: number;
  lefts: number;
}

/** One bar for everyone who opened an article: read, skimmed, left early. */
export function Split({ reads, skims, lefts, max }: Outcomes & { max: number }) {
  const total = reads + skims + lefts;
  const parts = [
    { kind: "r", n: reads, last: skims + lefts === 0 },
    { kind: "s", n: skims, last: lefts === 0 },
    { kind: "l", n: lefts, last: true },
  ].filter((part) => part.n > 0);
  return (
    <span
      className="split"
      style={{ "--w": `${Math.max(2, (total / (max || 1)) * 100)}%` } as React.CSSProperties}
      aria-hidden="true"
    >
      {parts.map((part) => (
        <i
          key={part.kind}
          className={part.last ? `${part.kind} z` : part.kind}
          style={{ width: `${(part.n / total) * 100}%` }}
        />
      ))}
    </span>
  );
}

/** A line for everyone who came, dug out as far as they read. */
export function Trace({ share, fill }: { share: number; fill: number }) {
  return (
    <span
      className="trace"
      style={{ "--w": `${Math.max(2, share * 100)}%` } as React.CSSProperties}
      aria-hidden="true"
    >
      {fill > 0 && <i style={{ width: `${fill * 100}%` }} />}
    </span>
  );
}

export function avatarUrl(hash: string): string {
  return `/api/dashboard/avatar/${hash}`;
}

export function Face({ hash, read = false }: { hash: string; read?: boolean }) {
  return (
    <span className={read ? "face r" : "face"}>
      <img src={avatarUrl(hash)} alt="" loading="lazy" decoding="async" />
    </span>
  );
}

export interface Fact {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  title?: string;
}

export function Facts({ items }: { items: Fact[] }) {
  return (
    <dl>
      {items.map((item) => (
        <div key={item.label} data-tip={item.title}>
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.title && <span className="sr">. {item.title}. </span>}
            <small>{item.note || "\u00a0"}</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The figures under an outcome bar double as its legend. */
export function OutcomeLegend({ reads, skims, lefts }: Outcomes) {
  const total = reads + skims + lefts;
  return (
    <div className="legend">
      {(
        [
          ["r", reads, "read"],
          ["s", skims, "skimmed"],
          ["l", lefts, "left early"],
        ] as const
      ).map(([mark, n, label]) => (
        <div key={mark} className="fig">
          <Swatch mark={mark} />
          <b>{pct(n, total)}%</b>
          <span>
            {label}, {n.toLocaleString("en-US")}
          </span>
        </div>
      ))}
    </div>
  );
}
