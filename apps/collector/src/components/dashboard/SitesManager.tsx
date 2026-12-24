// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { DashboardSite, SitePulse, SiteSectionConfig } from "@/db/dashboard";
import type { LiveHitStatus } from "@/db/sites";
import { countOf } from "@/lib/format";
import { formatDuration, minReadMsForWords } from "@/lib/reading";
import { MAX_READING_WPM, MAX_SITE_SECTIONS, MIN_READING_WPM } from "@/lib/site-config";
import { lanternUrl } from "./art/lantern";
import { useIsomorphicLayoutEffect } from "./art/use-drawing";
import { CodeBlock, collectorBase, CopyButton, snippetText, SNIPPETS, type SnippetKind } from "./Snippet";

interface SitesManagerProps {
  initialSites: DashboardSite[];
  pulse: Record<string, SitePulse>;
  writable: boolean;
  initialCollectorHost: string | null;
  allowLocalhostEnv: boolean;
  /** From the address: which site to open, and whether to start with a new one. */
  requestedSite: string | null;
  startNew: boolean;
}

type Tab = "setup" | "settings";

function Lamp({ lit }: { lit: boolean }) {
  const [src, setSrc] = useState<string>();
  useIsomorphicLayoutEffect(() => setSrc(lanternUrl(lit)), [lit]);
  return <img className="lamp" alt="" src={src} width={44} height={77} />;
}

export function SitesManager({
  initialSites,
  pulse,
  writable,
  initialCollectorHost,
  allowLocalhostEnv,
  requestedSite,
  startNew,
}: SitesManagerProps) {
  const router = useRouter();
  const [sites, setSites] = useState(initialSites);
  const [selectedId, setSelectedId] = useState(
    initialSites.find((s) => s.id === requestedSite)?.id ?? initialSites[0]?.id ?? null
  );
  const [adding, setAdding] = useState(startNew || initialSites.length === 0);
  const [tab, setTab] = useState<Tab>("setup");
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef(0);
  const [host, setHost] = useState(initialCollectorHost ?? "");

  useEffect(() => {
    if (!initialCollectorHost) setHost(window.location.host);
  }, [initialCollectorHost]);

  // The site menu in the header and the search box change the address, not this component
  useEffect(() => {
    if (requestedSite) {
      setSelectedId(requestedSite);
      setAdding(startNew);
    }
  }, [requestedSite, startNew]);

  const say = (text: string) => {
    setNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const site = sites.find((s) => s.id === selectedId) ?? sites[0] ?? null;
  const replace = (next: DashboardSite) =>
    setSites((all) =>
      all.some((s) => s.id === next.id) ? all.map((s) => (s.id === next.id ? next : s)) : [...all, next]
    );

  return (
    <div className="sites">
      <section className="site-list">
        <div className="head">
          <h1 className="title">Sites</h1>
        </div>
        {sites.length > 0 && (
          <ul id="siteList">
            {sites.map((s) => {
              const beat = pulse[s.id];
              const lit = beat?.alive ?? false;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={!adding && s.id === site?.id}
                    onClick={() => {
                      setSelectedId(s.id);
                      setAdding(false);
                      // Keeps the header and the links on the same site without a round trip
                      window.history.replaceState(null, "", `?site=${encodeURIComponent(s.id)}`);
                    }}
                  >
                    <Lamp lit={lit} />
                    <b>{s.name}</b>
                    <span>{s.domains[0]}</span>
                    <small>{lit ? `${countOf(beat?.viewsToday ?? 0, "view")} today` : "No visits lately"}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {writable ? (
          <button type="button" className="btn hollow" onClick={() => setAdding(true)} disabled={adding}>
            Add a site
          </button>
        ) : (
          <p className="help">
            This panel can only read, because <code>DATABASE_URL</code> is not set. Add or change sites with{" "}
            <code>pnpm site:add</code> or <code>pnpm site:sync</code>.
          </p>
        )}
        {allowLocalhostEnv && (
          <p className="help">
            <code>ALLOW_LOCALHOST_ORIGIN=1</code> is on, so visits from localhost count for every site.
          </p>
        )}
      </section>

      <section className="site-page">
        {adding || !site ? (
          <>
            <h2 className="big-h">Add a site</h2>
            <SiteForm
              key="new"
              site={null}
              taken={sites.map((s) => s.id)}
              writable={writable}
              onCancel={sites.length > 0 ? () => setAdding(false) : undefined}
              onSaved={(saved) => {
                replace(saved);
                setSelectedId(saved.id);
                setAdding(false);
                setTab("setup");
                say("Site added. Now put the script on it.");
                router.replace(`/dashboard/sites?site=${encodeURIComponent(saved.id)}`);
                router.refresh();
              }}
            />
          </>
        ) : (
          <>
            <div className="tabs" role="tablist" aria-label={site.name}>
              {(
                [
                  ["setup", "Setup"],
                  ["settings", "Settings"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={tab === key}
                  aria-controls="site-panel"
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div id="site-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
              {tab === "setup" ? (
                <SiteSetup
                  key={site.id}
                  site={site}
                  writable={writable}
                  host={host}
                  onHost={setHost}
                  onShare={(shareToken, text) => {
                    replace({ ...site, shareToken });
                    say(text);
                    router.refresh();
                  }}
                />
              ) : (
                <SiteForm
                  key={site.id}
                  site={site}
                  taken={[]}
                  writable={writable}
                  onSaved={(saved) => {
                    replace(saved);
                    say("Saved");
                    router.refresh();
                  }}
                />
              )}
            </div>
          </>
        )}
      </section>
      <p className={notice ? "toast on" : "toast"} role="status">
        {notice}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

interface VerifyResponse {
  ok: boolean;
  message?: string;
  latencyMs?: number;
  liveStatus?: LiveHitStatus;
}

function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${countOf(minutes, "minute")} ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${countOf(hours, "hour")} ago` : `${countOf(Math.round(hours / 24), "day")} ago`;
}

function SiteSetup({
  site,
  writable,
  host,
  onHost,
  onShare,
}: {
  site: DashboardSite;
  writable: boolean;
  host: string;
  onHost: (host: string) => void;
  onShare: (token: string | null, said: string) => void;
}) {
  const [kind, setKind] = useState<SnippetKind>("html");
  const [busy, setBusy] = useState<"send_test" | "check" | null>(null);
  const [answer, setAnswer] = useState<{ lit: boolean; head: string; text: string } | null>(null);
  const base = collectorBase(host);
  const snippet = SNIPPETS.find((s) => s.kind === kind)!;
  const exact = site.domains.filter((d) => !d.startsWith("*."));

  const verify = async (mode: "send_test" | "check") => {
    setBusy(mode);
    try {
      const res = await fetch("/api/dashboard/sites/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, mode }),
      });
      const data = (await res.json()) as VerifyResponse;
      const latest = data.liveStatus?.latestHit;
      if (!data.ok) {
        setAnswer({ lit: false, head: "That did not work.", text: data.message ?? "Try again in a moment." });
      } else if (mode === "send_test") {
        setAnswer({
          lit: true,
          head: "It works.",
          text: `The visit was accepted, saved, read back and removed, in ${data.latencyMs ?? 0} ms.`,
        });
      } else if (latest) {
        setAnswer({
          lit: true,
          head: "Visits are arriving.",
          text: `${countOf(data.liveStatus?.totalViews24h ?? 0, "view")} in the last 24 hours, the latest ${ago(latest.ts)} on ${latest.path}.`,
        });
      } else {
        setAnswer({
          lit: false,
          head: "Nothing yet.",
          text: `Open ${site.domains[0]} in another tab, then look again. If you excluded this browser, use a different one.`,
        });
      }
    } catch {
      setAnswer({ lit: false, head: "Okur could not be reached.", text: "Try again in a moment." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <section>
        <h2>Add the script</h2>
        <p>Put it once in the head of every page. It is under 3 KB and sets no cookie.</p>
        <div className="snip">
          <div className="sort" role="group" aria-label="Kind of site">
            {SNIPPETS.map((s) => (
              <button key={s.kind} type="button" aria-pressed={kind === s.kind} onClick={() => setKind(s.kind)}>
                {s.label}
              </button>
            ))}
          </div>
          <label className="host">
            Okur runs at{" "}
            <input value={host} onChange={(e) => onHost(e.target.value)} spellCheck={false} autoComplete="off" />
          </label>
        </div>
        <CodeBlock goes={snippet.goes} text={snippetText(kind, site.id, base)} />
        {kind === "article" && (
          <p className="help">
            Okur measures each section that starts with a heading, and counts the article as read only when the
            end marker is reached.
          </p>
        )}
      </section>

      <section>
        <h2>Check that it works</h2>
        <p>
          The test sends one made-up visit all the way through and removes it again. The other button looks for
          real ones.
        </p>
        <p className="acts">
          <button
            type="button"
            className="btn"
            disabled={busy !== null || !writable}
            onClick={() => void verify("send_test")}
          >
            {busy === "send_test" ? "Sending" : "Send a test visit"}
          </button>
          <button type="button" className="btn hollow" disabled={busy !== null} onClick={() => void verify("check")}>
            {busy === "check" ? "Looking" : "Look for real visits"}
          </button>
        </p>
        <div className="answer" role="status">
          {answer && (
            <>
              <Lamp lit={answer.lit} />
              <span>
                <b>{answer.head}</b> {answer.text}
              </span>
            </>
          )}
        </div>
      </section>

      <section>
        <h2>Leave yourself out</h2>
        <p>
          Open your site once from this link in every browser you use. Your own visits are skipped from then on.
        </p>
        {exact.map((domain) => {
          const at = domain === "::1" ? "[::1]" : domain;
          const url = `${/^(localhost|127\.0\.0\.1|::1)$/.test(domain) ? "http" : "https"}://${at}/?notrack=`;
          return (
            <div key={domain} className="link">
              <code>{url}1</code>
              <CopyButton text={`${url}1`} label={`Copy the link for ${domain}`} />
              <a href={`${url}1`} target="_blank" rel="noreferrer">
                Open
              </a>
              <a href={`${url}0`} target="_blank" rel="noreferrer">
                Count me again
              </a>
            </div>
          );
        })}
        {exact.length === 0 && (
          <p>
            This site only has wildcard domains. Add <code>/?notrack=1</code> to any address on it.
          </p>
        )}
      </section>

      <ShareLink site={site} base={base} writable={writable} onShare={onShare} />
    </>
  );
}

function ShareLink({
  site,
  base,
  writable,
  onShare,
}: {
  site: DashboardSite;
  base: string;
  writable: boolean;
  onShare: (token: string | null, said: string) => void;
}) {
  const [asking, setAsking] = useState<"rotate" | "revoke" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const url = `${base}/share/${site.shareToken}`;

  useEffect(() => {
    if (asking) yes.current?.focus();
  }, [asking]);

  const act = async (action: "rotate" | "revoke") => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/sites/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, action }),
      });
      const data = (await res.json()) as { shareToken?: string | null; message?: string };
      if (!res.ok) {
        setError(data.message ?? "The link could not be changed.");
        return;
      }
      setAsking(null);
      onShare(
        data.shareToken ?? null,
        action === "revoke"
          ? "Sharing is off"
          : site.shareToken
            ? "New link ready, the old one no longer works"
            : "Link created"
      );
    } catch {
      setError("Okur could not be reached. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2>Share the numbers</h2>
      <p>Anyone with the link sees totals, articles, sources and countries. They never see a single visitor.</p>
      {site.shareToken ? (
        <>
          <div className="link">
            <code>{url}</code>
            <CopyButton text={url} label="Copy the shared link" />
            <a href={`/share/${encodeURIComponent(site.shareToken)}`} target="_blank" rel="noreferrer">
              Open
            </a>
          </div>
          {writable &&
            (asking ? (
              <p className="ask" role="alertdialog" aria-label="Please confirm">
                {asking === "revoke" ? "Turn sharing off?" : "Make a new link?"} The{" "}
                {asking === "revoke" ? "link stops" : "old one stops"} working for everyone who has it.
                <button ref={yes} type="button" className="btn" disabled={busy} onClick={() => void act(asking)}>
                  {asking === "revoke" ? "Turn off" : "Make a new link"}
                </button>
                <button type="button" className="btn hollow" onClick={() => setAsking(null)}>
                  Keep it
                </button>
              </p>
            ) : (
              <p className="acts plain">
                <button type="button" onClick={() => setAsking("rotate")}>
                  Make a new link
                </button>
                <button type="button" onClick={() => setAsking("revoke")}>
                  Turn sharing off
                </button>
              </p>
            ))}
        </>
      ) : writable ? (
        <p className="acts">
          <button type="button" className="btn hollow" disabled={busy} onClick={() => void act("rotate")}>
            {busy ? "Creating" : "Create a link"}
          </button>
        </p>
      ) : (
        <p>Sharing is off for this site.</p>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */

interface SectionDraft {
  key: number;
  /** Sections saved before keep their ID, because links and filters use it. */
  id: string | null;
  label: string;
  prefix: string;
  isArticle: boolean;
}

const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

function toSections(drafts: SectionDraft[]): SiteSectionConfig[] {
  const used = new Set(drafts.flatMap((d) => (d.id ? [d.id] : [])));
  return drafts
    .filter((d) => d.label.trim())
    .map((d) => {
      let id = d.id;
      if (!id) {
        const stem = slug(d.label) || slug(d.prefix) || "section";
        id = stem === "all" || stem === "other" ? `${stem}-pages` : stem;
        for (let n = 2; used.has(id); n += 1) id = `${stem.slice(0, 28)}-${n}`;
        used.add(id);
      }
      return {
        id,
        label: d.label.trim(),
        prefix: d.prefix.trim(),
        ...(d.isArticle ? { isArticle: true } : {}),
      };
    });
}

/** Every row says what it is and why on the left, and holds its control on the right. */
function Field({
  id,
  name,
  help,
  children,
}: {
  id?: string;
  name: string;
  help: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <div>
        {id ? <label htmlFor={id}>{name}</label> : <p className="lab">{name}</p>}
        <p className="help" id={id ? `${id}Help` : undefined}>
          {help}
        </p>
      </div>
      <div>{children}</div>
    </div>
  );
}

function SiteForm({
  site,
  taken,
  writable,
  onSaved,
  onCancel,
}: {
  site: DashboardSite | null;
  taken: string[];
  writable: boolean;
  onSaved: (site: DashboardSite) => void;
  onCancel?: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const nextKey = useRef(0);
  const draft = (s?: SiteSectionConfig): SectionDraft => ({
    key: (nextKey.current += 1),
    id: s?.id ?? null,
    label: s?.label ?? "",
    prefix: s?.prefix ?? "/",
    isArticle: Boolean(s?.isArticle),
  });
  const [name, setName] = useState(site?.name ?? "");
  const [id, setId] = useState(site?.id ?? "");
  const [ownId, setOwnId] = useState(false);
  const [domains, setDomains] = useState(site?.domains.join("\n") ?? "");
  const [wpm, setWpm] = useState(String(site?.config.readingWpm ?? 230));
  const [sections, setSections] = useState<SectionDraft[]>(() => (site?.config.sections ?? []).map(draft));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const speed = Number(wpm);
  const speedOk = speed >= MIN_READING_WPM && speed <= MAX_READING_WPM;
  const focus = (selector: string) => form.current?.querySelector<HTMLElement>(selector)?.focus();
  const change = (key: number, patch: Partial<SectionDraft>) =>
    setSections((all) => all.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writable || saving) return;
    const hosts = domains.split(/[\s,]+/).filter(Boolean);
    const unfinished = sections.find((s) => s.label.trim() && !s.prefix.trim());
    const wrong: [string, string] | null = !name.trim()
      ? ["#fName", "Give the site a name."]
      : !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)
        ? ["#fId", "The ID can only have lowercase letters, numbers, hyphens and underscores."]
        : taken.includes(id)
          ? ["#fId", "Another site already uses this ID."]
          : hosts.length === 0
            ? ["#fDom", "Add at least one domain, or no visit will be accepted."]
            : !speedOk
              ? ["#fWpm", `Choose a reading speed between ${MIN_READING_WPM} and ${MAX_READING_WPM}.`]
              : unfinished
                ? [`[data-prefix="${unfinished.key}"]`, "Every section needs the path it starts with."]
                : null;
    if (wrong) {
      setError(wrong[1]);
      focus(wrong[0]);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          name: name.trim(),
          domains: hosts,
          config: {
            readingWpm: speed,
            sections: toSections(sections),
            // Not editable here, but it must survive a save
            articlePrefixes: site?.config.articlePrefixes ?? [],
          },
        }),
      });
      const data = (await res.json()) as { site?: DashboardSite; message?: string };
      if (!res.ok || !data.site) {
        setError(data.message ?? "The site could not be saved.");
        return;
      }
      setDomains(data.site.domains.join("\n"));
      setSections(data.site.config.sections.map(draft));
      onSaved(data.site);
    } catch {
      setError("Okur could not be reached. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="siteForm" ref={form} noValidate onSubmit={(e) => void submit(e)}>
      <fieldset disabled={!writable}>
        <Field id="fName" name="Name" help="Shown in this panel and on the shared page.">
          <input
            id="fName"
            aria-describedby="fNameHelp"
            value={name}
            placeholder="My blog"
            onChange={(e) => {
              setName(e.target.value);
              if (!site && !ownId) setId(slug(e.target.value));
            }}
          />
        </Field>
        <Field
          id="fId"
          name="ID"
          help={
            site
              ? "Fixed, because the script on your site uses it."
              : "Goes into the script. It cannot be changed later."
          }
        >
          <input
            id="fId"
            className="mono"
            aria-describedby="fIdHelp"
            value={id}
            readOnly={Boolean(site)}
            placeholder="my-blog"
            spellCheck={false}
            onChange={(e) => {
              setOwnId(true);
              setId(e.target.value.trim().toLowerCase());
            }}
          />
        </Field>
        <Field
          id="fDom"
          name="Domains"
          help={
            <>
              One per line. Visits from anywhere else are refused. Use <code>*.example.com</code> for every
              subdomain.
            </>
          }
        >
          <textarea
            id="fDom"
            className="mono"
            aria-describedby="fDomHelp"
            rows={Math.max(2, domains.split("\n").length + 1)}
            spellCheck={false}
            placeholder="example.com"
            value={domains}
            onChange={(e) => setDomains(e.target.value)}
          />
        </Field>
        <Field id="fWpm" name="Reading speed" help="How fast your readers read. Lower it for technical writing.">
          <div className="pace">
            <input
              type="range"
              min={MIN_READING_WPM}
              max={MAX_READING_WPM}
              step={5}
              value={speedOk ? speed : 230}
              aria-label="Reading speed"
              style={
                {
                  "--at": `${(((speedOk ? speed : 230) - MIN_READING_WPM) / (MAX_READING_WPM - MIN_READING_WPM)) * 100}%`,
                } as React.CSSProperties
              }
              onChange={(e) => setWpm(e.target.value)}
            />
            <input
              id="fWpm"
              type="number"
              min={MIN_READING_WPM}
              max={MAX_READING_WPM}
              step={5}
              value={wpm}
              aria-describedby="fWpmHelp wpmSay"
              onChange={(e) => setWpm(e.target.value)}
            />
            <span>words a minute</span>
          </div>
          <p className="help" id="wpmSay" aria-live="polite">
            {speedOk
              ? `At this speed, an article of 1,500 words counts as read after ${formatDuration(minReadMsForWords(1500, speed))}, once the end is reached.`
              : `Choose a speed between ${MIN_READING_WPM} and ${MAX_READING_WPM}.`}
          </p>
        </Field>
        <Field name="Sections" help="Parts of the site you want to look at on their own.">
          <ul className="secs">
            {sections.map((s) => (
              <li key={s.key}>
                <input
                  aria-label="Section name"
                  placeholder="Blog"
                  value={s.label}
                  data-label={s.key}
                  onChange={(e) => change(s.key, { label: e.target.value })}
                />
                <input
                  className="mono"
                  aria-label="Path it starts with"
                  placeholder="/blog"
                  spellCheck={false}
                  value={s.prefix}
                  data-prefix={s.key}
                  onChange={(e) => change(s.key, { prefix: e.target.value })}
                />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={s.isArticle}
                    onChange={(e) => change(s.key, { isArticle: e.target.checked })}
                  />
                  <span>Has articles</span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove the section ${s.label}`}
                  onClick={() => {
                    setSections((all) => all.filter((x) => x.key !== s.key));
                    focus(".more-sec");
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {sections.length < MAX_SITE_SECTIONS && (
            <button
              type="button"
              className="more-sec"
              onClick={() => {
                const added = draft();
                setSections((all) => [...all, added]);
                window.requestAnimationFrame(() => focus(`[data-label="${added.key}"]`));
              }}
            >
              Add a section
            </button>
          )}
        </Field>
        <div className="send">
          <button className="btn" disabled={saving}>
            {saving ? "Saving" : site ? "Save" : "Add the site"}
          </button>
          {onCancel && (
            <button type="button" className="btn hollow" onClick={onCancel}>
              Cancel
            </button>
          )}
          <p className="err" role="alert">
            {error}
          </p>
        </div>
      </fieldset>
    </form>
  );
}
