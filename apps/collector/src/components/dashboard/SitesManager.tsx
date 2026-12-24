// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import {
  Activity,
  Check,
  Copy,
  EyeOff,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { DashboardSite, SiteSectionConfig } from "@/db/dashboard";
import type { LiveHitStatus } from "@/db/sites";

interface SitesManagerProps {
  initialSites: DashboardSite[];
  writable: boolean;
  initialCollectorHost: string | null;
  allowLocalhostEnv: boolean;
}

type RightTab = "setup" | "edit";
type SnippetTab = "html" | "next" | "npm" | "article";

interface SectionDraft {
  _key: string;
  id: string;
  label: string;
  prefix: string;
  isArticle: boolean;
}

let draftCounter = 0;
function nextDraftKey(): string {
  draftCounter += 1;
  return `sec-${draftCounter}`;
}

interface VerifyResponse {
  ok: boolean;
  mode: "check" | "send_test";
  message?: string;
  latencyMs?: number;
  probeOrigin?: string;
  liveStatus?: LiveHitStatus;
}

function toSectionDrafts(sections: SiteSectionConfig[]): SectionDraft[] {
  return sections.map((s) => ({
    _key: nextDraftKey(),
    id: s.id,
    label: s.label,
    prefix: s.prefix,
    isArticle: Boolean(s.isArticle),
  }));
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function buildDomainUrl(domain: string, query: string): string {
  const clean = domain.trim().toLowerCase();
  const isLocal = clean === "localhost" || clean === "127.0.0.1" || clean === "::1";
  const proto = isLocal ? "http" : "https";
  const host = clean === "::1" ? "[::1]" : clean;
  return `${proto}://${host}/${query}`;
}

export function SitesManager({
  initialSites,
  writable,
  initialCollectorHost,
  allowLocalhostEnv,
}: SitesManagerProps) {
  const router = useRouter();
  const [sites, setSites] = useState<DashboardSite[]>(initialSites);
  const [selectedId, setSelectedId] = useState<string | null>(initialSites[0]?.id ?? null);
  const [rightTab, setRightTab] = useState<RightTab>(initialSites.length === 0 ? "edit" : "setup");
  const [isCreating, setIsCreating] = useState<boolean>(initialSites.length === 0);

  // Form state
  const [formId, setFormId] = useState<string>("");
  const [formName, setFormName] = useState<string>("");
  const [formDomains, setFormDomains] = useState<string>("");
  const [formWpm, setFormWpm] = useState<string>("230");
  const [formSections, setFormSections] = useState<SectionDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Setup & Verify state
  const [collectorHost, setCollectorHost] = useState<string>(
    initialCollectorHost || "analytics.example.com"
  );
  const [snippetTab, setSnippetTab] = useState<SnippetTab>("html");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [verifying, setVerifying] = useState<"check" | "send_test" | null>(null);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [confirmShareAction, setConfirmShareAction] = useState<"rotate" | "revoke" | null>(null);

  useEffect(() => {
    if (!confirmShareAction) return;
    const timer = window.setTimeout(() => setConfirmShareAction(null), 4500);
    return () => window.clearTimeout(timer);
  }, [confirmShareAction]);

  useEffect(() => {
    if (!initialCollectorHost && typeof window !== "undefined") {
      setCollectorHost(window.location.host);
    }
  }, [initialCollectorHost]);

  const selectedSite = useMemo(
    () => sites.find((s) => s.id === selectedId) ?? sites[0] ?? null,
    [sites, selectedId]
  );

  const loadSiteIntoForm = (site: DashboardSite) => {
    setIsCreating(false);
    setFormId(site.id);
    setFormName(site.name);
    setFormDomains(site.domains.join("\n"));
    setFormWpm(String(site.config.readingWpm));
    setFormSections(toSectionDrafts(site.config.sections));
    setFormError(null);
    setFormNotice(null);
  };

  const startNewSite = () => {
    setIsCreating(true);
    setFormId("");
    setFormName("");
    setFormDomains("");
    setFormWpm("230");
    setFormSections([
      { _key: nextDraftKey(), id: "blog", label: "Blog", prefix: "/blog", isArticle: true },
    ]);
    setFormError(null);
    setFormNotice(null);
    setConfirmShareAction(null);
    setRightTab("edit");
  };

  const openSetupFor = (site: DashboardSite) => {
    setSelectedId(site.id);
    setIsCreating(false);
    setRightTab("setup");
    setVerifyResult(null);
    setFormError(null);
    setConfirmShareAction(null);
  };

  const openEditFor = (site: DashboardSite) => {
    setSelectedId(site.id);
    loadSiteIntoForm(site);
    setConfirmShareAction(null);
    setRightTab("edit");
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors.
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writable || saving) return;

    setSaving(true);
    setFormError(null);
    setFormNotice(null);

    const domains = formDomains
      .split(/[\s,]+/)
      .map((d) => d.trim())
      .filter(Boolean);

    const sections = formSections
      .filter((s) => s.id.trim() || s.prefix.trim())
      .map((s) => ({
        id: s.id.trim().toLowerCase(),
        label: s.label.trim() || s.id.trim(),
        prefix: s.prefix.trim(),
        ...(s.isArticle ? { isArticle: true } : {}),
      }));

    try {
      const res = await fetch("/api/dashboard/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: formId.trim().toLowerCase(),
          name: formName.trim(),
          domains,
          config: {
            readingWpm: Number.parseInt(formWpm, 10) || 230,
            sections,
          },
        }),
      });
      const payload = (await res.json()) as {
        site?: DashboardSite;
        created?: boolean;
        message?: string;
      };

      if (!res.ok || !payload.site) {
        setFormError(payload.message ?? "Could not save site.");
        return;
      }

      const saved = payload.site;
      setSites((prev) => {
        const exists = prev.some((item) => item.id === saved.id);
        return exists
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [...prev, saved];
      });
      setSelectedId(saved.id);
      setIsCreating(false);
      setFormNotice(
        payload.created
          ? `Site "${saved.id}" created. Copy the snippet below and verify ingestion.`
          : `Saved changes to "${saved.id}".`
      );
      if (payload.created) {
        setRightTab("setup");
        setVerifyResult(null);
      } else {
        loadSiteIntoForm(saved);
      }
      router.refresh();
    } catch {
      setFormError("Network error while saving site.");
    } finally {
      setSaving(false);
    }
  };

  const runVerify = async (mode: "check" | "send_test") => {
    if (!selectedSite || verifying) return;
    setVerifying(mode);
    try {
      const res = await fetch("/api/dashboard/sites/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: selectedSite.id, mode }),
      });
      const data = (await res.json()) as VerifyResponse;
      setVerifyResult(data);
    } catch {
      setVerifyResult({
        ok: false,
        mode,
        message: "Failed to reach the verification endpoint.",
      });
    } finally {
      setVerifying(null);
    }
  };

  const handleShareAction = async (action: "rotate" | "revoke") => {
    if (!selectedSite || !writable || shareBusy) return;
    if (selectedSite.shareToken && confirmShareAction !== action) {
      setConfirmShareAction(action);
      return;
    }
    setConfirmShareAction(null);
    setShareBusy(true);
    setFormError(null);
    setFormNotice(null);
    try {
      const res = await fetch("/api/dashboard/sites/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: selectedSite.id, action }),
      });
      const data = (await res.json()) as { shareToken?: string | null; message?: string };
      if (!res.ok) {
        setFormError(data.message ?? "Could not update share link.");
        return;
      }
      const nextToken = data.shareToken ?? null;
      setSites((prev) =>
        prev.map((item) =>
          item.id === selectedSite.id ? { ...item, shareToken: nextToken } : item
        )
      );
      setFormNotice(
        action === "revoke"
          ? `Revoked public share link for "${selectedSite.id}".`
          : selectedSite.shareToken
            ? `Rotated public share link for "${selectedSite.id}". Previous URL is no longer valid.`
            : `Enabled public share link for "${selectedSite.id}".`
      );
      router.refresh();
    } catch {
      setFormError("Network error updating share link.");
    } finally {
      setShareBusy(false);
    }
  };

  const normalizedCollectorBase = useMemo(() => {
    const raw = collectorHost.trim();
    if (!raw) return "https://analytics.example.com";
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      return raw.replace(/\/+$/, "");
    }
    const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(raw) ? "http" : "https";
    return `${proto}://${raw.replace(/\/+$/, "")}`;
  }, [collectorHost]);

  const snippets = useMemo(() => {
    const siteId = selectedSite?.id ?? "my-blog";
    return {
      html: `<script\n  defer\n  src="${normalizedCollectorBase}/okur.js"\n  data-site="${siteId}"\n></script>`,
      next: `import Script from "next/script";\n\n<Script\n  src="${normalizedCollectorBase}/okur.js"\n  data-site="${siteId}"\n  strategy="afterInteractive"\n/>`,
      npm: `npm install okur\n\n// In your client entry:\nimport { initOkur } from "okur";\n\ninitOkur({\n  site: "${siteId}",\n  endpoint: "${normalizedCollectorBase}/api/e",\n});`,
      article: `<article data-okur-article>\n  <!-- Each <h2> inside a <section> builds the margin dwell view -->\n  <section>\n    <h2 id="introduction">Introduction</h2>\n    <p>...</p>\n  </section>\n  <div data-okur-end aria-hidden="true"></div>\n</article>`,
    };
  }, [selectedSite, normalizedCollectorBase]);

  const optOutDomains = useMemo(() => {
    if (!selectedSite) return [];
    return selectedSite.domains.filter((d) => !d.startsWith("*."));
  }, [selectedSite]);

  return (
    <div className="okur-sites-layout">
      <section className="okur-block okur-sites-list-panel">
        <div className="okur-block-head">
          <h2 className="okur-block-title">
            Configured sites <span className="okur-count">{sites.length}</span>
          </h2>
          {writable && (
            <button type="button" className="okur-btn okur-btn-primary" onClick={startNewSite}>
              <Plus size={14} aria-hidden="true" />
              New site
            </button>
          )}
        </div>

        {!writable && (
          <div className="okur-callout">
            <strong>Read-only mode:</strong> <code className="okur-mono">DATABASE_URL</code> is not
            set in this environment. You can inspect snippets, verify live hits, and opt out your
            browser here; use <code className="okur-mono">pnpm site:add</code> or{" "}
            <code className="okur-mono">pnpm site:sync</code> to create or edit sites.
          </div>
        )}

        {allowLocalhostEnv && (
          <div className="okur-callout okur-callout-subtle">
            <code className="okur-mono">ALLOW_LOCALHOST_ORIGIN=1</code> is active: requests from{" "}
            <code className="okur-mono">localhost</code> and{" "}
            <code className="okur-mono">127.0.0.1</code> are accepted for all sites in development.
          </div>
        )}

        {sites.length === 0 ? (
          <p className="okur-muted" style={{ margin: "18px 0 6px" }}>
            No sites yet. Create your first site on the right, or sync an{" "}
            <code className="okur-mono">okur.yml</code> file with{" "}
            <code className="okur-mono">pnpm site:sync</code>.
          </p>
        ) : (
          <div className="okur-site-cards">
            {sites.map((site) => {
              const isSelected = !isCreating && selectedSite?.id === site.id;
              return (
                <article
                  key={site.id}
                  className="okur-site-card"
                  data-selected={isSelected ? "true" : undefined}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("button, a")) return;
                    openSetupFor(site);
                  }}
                >
                  <div className="okur-site-card-top">
                    <div>
                      <h3 className="okur-site-card-title">{site.name}</h3>
                      <div className="okur-site-card-id">
                        <span className="okur-mono">{site.id}</span>
                        <span>·</span>
                        <span>{site.config.readingWpm} wpm</span>
                        {site.config.sections.length > 0 && (
                          <>
                            <span>·</span>
                            <span>{site.config.sections.length} sections</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="okur-site-card-actions">
                      <button
                        type="button"
                        className="okur-btn okur-btn-compact"
                        onClick={() => openSetupFor(site)}
                      >
                        <Globe size={12} aria-hidden="true" />
                        Setup
                      </button>
                      <button
                        type="button"
                        className="okur-btn okur-btn-compact"
                        onClick={() => openEditFor(site)}
                      >
                        <Settings2 size={12} aria-hidden="true" />
                        Edit
                      </button>
                    </div>
                  </div>
                  <div className="okur-domain-chips">
                    {site.domains.map((domain) => (
                      <span key={domain} className="okur-domain-chip">
                        {domain}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="okur-block okur-sites-detail-panel">
        {selectedSite && !isCreating && (
          <div className="okur-sites-tab-bar">
            <div
              className="okur-segmented"
              role="tablist"
              aria-label="Site panel mode"
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  e.preventDefault();
                  if (rightTab === "setup") {
                    loadSiteIntoForm(selectedSite);
                    setRightTab("edit");
                  } else {
                    setRightTab("setup");
                  }
                }
              }}
            >
              <button
                id="okur-tab-setup"
                type="button"
                role="tab"
                aria-selected={rightTab === "setup"}
                aria-controls="okur-panel-setup"
                tabIndex={rightTab === "setup" ? 0 : -1}
                onClick={() => setRightTab("setup")}
              >
                Install &amp; Verify
              </button>
              <button
                id="okur-tab-edit"
                type="button"
                role="tab"
                aria-selected={rightTab === "edit"}
                aria-controls="okur-panel-edit"
                tabIndex={rightTab === "edit" ? 0 : -1}
                onClick={() => {
                  loadSiteIntoForm(selectedSite);
                  setRightTab("edit");
                }}
              >
                Site Settings
              </button>
            </div>
            <span className="okur-mono okur-muted" style={{ fontSize: "0.78rem" }}>
              {selectedSite.id}
            </span>
          </div>
        )}

        {formError && (
          <div className="okur-banner okur-banner-err" role="alert">
            {formError}
          </div>
        )}

        {formNotice && (
          <div className="okur-banner okur-banner-ok" role="status">
            <Check size={14} aria-hidden="true" />
            <span>{formNotice}</span>
          </div>
        )}

        {rightTab === "setup" && selectedSite && !isCreating ? (
          <div
            id="okur-panel-setup"
            role="tabpanel"
            aria-labelledby="okur-tab-setup"
            className="okur-setup-stack"
          >
            <div className="okur-setup-section">
              <div className="okur-setup-head">
                <h2 className="okur-block-title">1. Install tracker snippet</h2>
                <label className="okur-inline-field">
                  <span>Collector host</span>
                  <input
                    type="text"
                    className="okur-input okur-input-sm okur-mono"
                    value={collectorHost}
                    onChange={(e) => setCollectorHost(e.target.value)}
                    placeholder="analytics.example.com"
                  />
                </label>
              </div>

              <div className="okur-snippet-bar">
                <div
                  className="okur-snippet-tabs"
                  role="tablist"
                  aria-label="Snippet format"
                  onKeyDown={(e) => {
                    const order: SnippetTab[] = ["html", "next", "npm", "article"];
                    const cur = order.indexOf(snippetTab);
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      setSnippetTab(order[(cur + 1) % order.length]!);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      setSnippetTab(order[(cur - 1 + order.length) % order.length]!);
                    }
                  }}
                >
                  {(
                    [
                      ["html", "HTML / Astro"],
                      ["next", "Next.js"],
                      ["npm", "npm (okur)"],
                      ["article", "Article markup"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      id={`okur-snippet-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={snippetTab === key}
                      aria-controls="okur-snippet-panel"
                      tabIndex={snippetTab === key ? 0 : -1}
                      className="okur-snippet-tab"
                      onClick={() => setSnippetTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="okur-btn okur-btn-compact"
                  onClick={() => copyText(`snippet-${snippetTab}`, snippets[snippetTab])}
                >
                  {copiedKey === `snippet-${snippetTab}` ? (
                    <>
                      <Check size={12} aria-hidden="true" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" /> Copy
                    </>
                  )}
                </button>
              </div>

              <pre
                id="okur-snippet-panel"
                role="tabpanel"
                aria-labelledby={`okur-snippet-tab-${snippetTab}`}
                className="okur-code okur-snippet-pre"
              >
                {snippets[snippetTab]}
              </pre>
            </div>

            <div className="okur-setup-section">
              <div className="okur-setup-head">
                <h2 className="okur-block-title">2. Verify ingestion</h2>
                <div className="okur-verify-actions">
                  <button
                    type="button"
                    className="okur-btn okur-btn-primary"
                    disabled={verifying !== null || !writable}
                    onClick={() => runVerify("send_test")}
                    title={
                      writable
                        ? "Send a synthetic pageview through /api/e, verify DB write+read, and clean it up"
                        : "Requires DATABASE_URL to send a synthetic test hit"
                    }
                  >
                    <Send size={13} aria-hidden="true" />
                    {verifying === "send_test" ? "Sending…" : "Send test hit"}
                  </button>
                  <button
                    type="button"
                    className="okur-btn"
                    disabled={verifying !== null}
                    onClick={() => runVerify("check")}
                  >
                    <RefreshCw size={13} aria-hidden="true" />
                    {verifying === "check" ? "Checking…" : "Check live traffic"}
                  </button>
                </div>
              </div>
              <p className="okur-field-help">
                <strong>Send test hit</strong> runs a real request through{" "}
                <code className="okur-mono">POST /api/e</code> using this site&apos;s allowed origin
                and cleans up the probe row immediately. <strong>Check live traffic</strong>{" "}
                confirms visits arriving from your live website.
              </p>

              {verifyResult && (
                <div
                  className={`okur-banner ${verifyResult.ok ? "okur-banner-ok" : "okur-banner-err"}`}
                  role="status"
                >
                  <Activity size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div className="okur-verify-body">
                    {verifyResult.message && <div>{verifyResult.message}</div>}
                    {verifyResult.liveStatus && (
                      <div className="okur-verify-meta okur-mono">
                        <span>24h views: {verifyResult.liveStatus.totalViews24h}</span>
                        <span>·</span>
                        <span>Last 15m: {verifyResult.liveStatus.recentViews15m}</span>
                        {verifyResult.liveStatus.latestHit ? (
                          <>
                            <span>·</span>
                            <span>
                              Latest: {verifyResult.liveStatus.latestHit.path} (
                              {formatRelativeTime(verifyResult.liveStatus.latestHit.ts)})
                            </span>
                          </>
                        ) : (
                          <>
                            <span>·</span>
                            <span>No live hits recorded yet</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="okur-setup-section">
              <h2 className="okur-block-title">3. Exclude this browser</h2>
              <p className="okur-field-help">
                Open your site once with <code className="okur-mono">?notrack=1</code> on each
                browser or device you use so your own visits are skipped.
              </p>
              {optOutDomains.length === 0 ? (
                <p className="okur-muted" style={{ fontSize: "0.86rem", margin: 0 }}>
                  Append <code className="okur-mono">/?notrack=1</code> to any matching subdomain URL
                  (for example <code className="okur-mono">https://blog.example.com/?notrack=1</code>
                  ).
                </p>
              ) : (
                <div className="okur-optout-list">
                  {optOutDomains.map((domain) => {
                    const disableUrl = buildDomainUrl(domain, "?notrack=1");
                    const enableUrl = buildDomainUrl(domain, "?notrack=0");
                    return (
                      <div key={domain} className="okur-optout-row">
                        <span className="okur-mono okur-optout-url">{disableUrl}</span>
                        <div className="okur-optout-actions">
                          <a
                            href={disableUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="okur-btn okur-btn-compact"
                          >
                            <EyeOff size={12} aria-hidden="true" />
                            Exclude browser
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            className="okur-btn okur-btn-compact"
                            aria-label={
                              copiedKey === `optout-${domain}`
                                ? `Copied exclude URL for ${domain}`
                                : `Copy exclude URL for ${domain}`
                            }
                            onClick={() => copyText(`optout-${domain}`, disableUrl)}
                          >
                            {copiedKey === `optout-${domain}` ? (
                              <Check size={12} aria-hidden="true" />
                            ) : (
                              <Copy size={12} aria-hidden="true" />
                            )}
                          </button>
                          <a
                            href={enableUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="okur-link-subtle okur-mono"
                            title="Re-enable tracking on this browser"
                          >
                            re-enable
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="okur-setup-section">
              <div className="okur-setup-head">
                <h2 className="okur-block-title">4. Public shared link (optional)</h2>
                {writable && !selectedSite.shareToken && (
                  <button
                    type="button"
                    className="okur-btn okur-btn-compact"
                    disabled={shareBusy}
                    onClick={() => handleShareAction("rotate")}
                  >
                    <Link2 size={12} aria-hidden="true" />
                    {shareBusy ? "Creating…" : "Enable public link"}
                  </button>
                )}
              </div>
              <p className="okur-field-help">
                Share a strictly read-only summary (traffic, read rate, top pages, sources
                and countries, but never individual visitor timelines) via an unguessable URL.
              </p>
              {selectedSite.shareToken ? (
                <div className="okur-optout-row">
                  <span className="okur-mono okur-optout-url">
                    {`${normalizedCollectorBase}/share/${selectedSite.shareToken}`}
                  </span>
                  <div className="okur-optout-actions">
                    <a
                      href={`/share/${encodeURIComponent(selectedSite.shareToken)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="okur-btn okur-btn-compact"
                    >
                      Open
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      className="okur-btn okur-btn-compact"
                      aria-label={
                        copiedKey === "share-url"
                          ? "Copied public share URL"
                          : "Copy public share URL"
                      }
                      onClick={() =>
                        copyText(
                          "share-url",
                          `${normalizedCollectorBase}/share/${selectedSite.shareToken}`
                        )
                      }
                    >
                      {copiedKey === "share-url" ? (
                        <Check size={12} aria-hidden="true" />
                      ) : (
                        <Copy size={12} aria-hidden="true" />
                      )}
                    </button>
                    {writable && (
                      <>
                        <button
                          type="button"
                          className={`okur-btn okur-btn-compact ${confirmShareAction === "rotate" ? "okur-btn-danger" : ""}`}
                          disabled={shareBusy}
                          onClick={() => handleShareAction("rotate")}
                        >
                          {confirmShareAction === "rotate" ? "Confirm rotate?" : "Rotate"}
                        </button>
                        <button
                          type="button"
                          className="okur-btn okur-btn-compact okur-btn-danger"
                          disabled={shareBusy}
                          onClick={() => handleShareAction("revoke")}
                        >
                          {confirmShareAction === "revoke" ? "Confirm revoke?" : "Revoke"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <p className="okur-muted" style={{ fontSize: "0.84rem", margin: 0 }}>
                  Public sharing is currently disabled for this site.
                </p>
              )}
            </div>
          </div>
        ) : (
          <form
            id="okur-panel-edit"
            role={selectedSite && !isCreating ? "tabpanel" : undefined}
            aria-labelledby={selectedSite && !isCreating ? "okur-tab-edit" : undefined}
            className="okur-site-form"
            onSubmit={handleSave}
          >
            <div className="okur-block-head" style={{ marginBottom: 14 }}>
              <h2 className="okur-block-title">
                {isCreating ? "Add a new site" : `Edit site: ${formId}`}
              </h2>
              {isCreating && selectedSite && (
                <button
                  type="button"
                  className="okur-btn okur-btn-compact"
                  onClick={() => {
                    setIsCreating(false);
                    setRightTab("setup");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="okur-form-grid">
              <label className="okur-field">
                <span className="okur-field-label">Site ID</span>
                <input
                  type="text"
                  className="okur-input okur-mono"
                  value={formId}
                  onChange={(e) => setFormId(e.target.value)}
                  disabled={!isCreating || !writable}
                  placeholder="my-blog"
                  required
                />
                <span className="okur-field-help">
                  Lowercase slug used in <code className="okur-mono">data-site=&quot;…&quot;</code>.
                </span>
              </label>

              <label className="okur-field">
                <span className="okur-field-label">Display name</span>
                <input
                  type="text"
                  className="okur-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  disabled={!writable}
                  placeholder="My Technical Blog"
                  required
                />
                <span className="okur-field-help">Shown in the sidebar and site switcher.</span>
              </label>
            </div>

            <label className="okur-field">
              <span className="okur-field-label">Allowed domains</span>
              <textarea
                className="okur-input okur-textarea okur-mono"
                rows={3}
                value={formDomains}
                onChange={(e) => setFormDomains(e.target.value)}
                disabled={!writable}
                placeholder={"example.com\nwww.example.com\n*.preview.example.com"}
                required
              />
              <span className="okur-field-help">
                One per line or comma-separated. Supports exact hosts (
                <code className="okur-mono">example.com</code>), wildcard subdomains (
                <code className="okur-mono">*.example.com</code>), and{" "}
                <code className="okur-mono">localhost</code> for local testing.
              </span>
            </label>

            <label className="okur-field" style={{ maxWidth: 260 }}>
              <span className="okur-field-label">Reading speed (WPM)</span>
              <input
                type="number"
                className="okur-input okur-mono"
                min={80}
                max={600}
                step={5}
                value={formWpm}
                onChange={(e) => setFormWpm(e.target.value)}
                disabled={!writable}
              />
              <span className="okur-field-help">
                Default 230 wpm. Used to classify Read vs. Skim at query time.
              </span>
            </label>

            <div className="okur-field">
              <div className="okur-field-head">
                <span className="okur-field-label">Sections (optional)</span>
                {writable && formSections.length < 12 && (
                  <button
                    type="button"
                    className="okur-btn okur-btn-compact"
                    onClick={() =>
                      setFormSections((prev) => [
                        ...prev,
                        { _key: nextDraftKey(), id: "", label: "", prefix: "/", isArticle: false },
                      ])
                    }
                  >
                    <Plus size={12} aria-hidden="true" />
                    Add section
                  </button>
                )}
              </div>
              <span className="okur-field-help">
                Path prefixes shown as quick filters in Overview and Visitors. Leave empty to hide
                the section bar.
              </span>

              {formSections.length > 0 && (
                <div className="okur-sections-editor">
                  {formSections.map((sec, idx) => (
                    <div key={sec._key} className="okur-section-row">
                      <input
                        type="text"
                        className="okur-input okur-input-sm okur-mono"
                        placeholder="id (blog)"
                        aria-label="Section ID"
                        value={sec.id}
                        disabled={!writable}
                        onChange={(e) =>
                          setFormSections((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, id: e.target.value } : row))
                          )
                        }
                      />
                      <input
                        type="text"
                        className="okur-input okur-input-sm"
                        placeholder="Label (Blog)"
                        aria-label="Section label"
                        value={sec.label}
                        disabled={!writable}
                        onChange={(e) =>
                          setFormSections((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, label: e.target.value } : row
                            )
                          )
                        }
                      />
                      <input
                        type="text"
                        className="okur-input okur-input-sm okur-mono"
                        placeholder="/blog"
                        aria-label="Path prefix"
                        value={sec.prefix}
                        disabled={!writable}
                        onChange={(e) =>
                          setFormSections((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, prefix: e.target.value } : row
                            )
                          )
                        }
                      />
                      <label className="okur-check-inline" title="Include paths under this prefix in Articles">
                        <input
                          type="checkbox"
                          checked={sec.isArticle}
                          disabled={!writable}
                          onChange={(e) =>
                            setFormSections((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, isArticle: e.target.checked } : row
                              )
                            )
                          }
                        />
                        <span>Articles</span>
                      </label>
                      {writable && (
                        <button
                          type="button"
                          className="okur-icon-btn"
                          aria-label="Remove section"
                          onClick={() =>
                            setFormSections((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="okur-form-actions">
              <button
                type="submit"
                className="okur-btn okur-btn-primary"
                disabled={!writable || saving}
              >
                {saving ? "Saving…" : isCreating ? "Create site & get snippet" : "Save site settings"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
