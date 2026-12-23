// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowLeft, Eye, LogIn, MousePointerClick, RotateCcw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BrowserIcon,
  CountryFlag,
  DeviceIcon,
  deviceLabel,
  OsIcon,
  SourceIcon,
} from "@/components/dashboard/icons";
import { VisitorAvatar } from "@/components/dashboard/VisitorAvatar";
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import {
  clampDays,
  getVisitorDetail,
  listDashboardSites,
  type VisitorEvent,
  type VisitorPageview,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { countryName, firstParam, formatLongDay, formatTime } from "@/lib/format";
import { formatDuration } from "@/lib/reading";
import { DIRECT_SOURCE } from "@/lib/sources";
import { isVisitorHash, visitorCode, visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const SESSION_GAP_MS = 30 * 60_000;

interface VisitorPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

type TimelineItem =
  | { kind: "session"; ts: string; index: number; gapMs: number | null }
  | { kind: "arrival"; ts: string; pv: VisitorPageview }
  | { kind: "view"; ts: string; pv: VisitorPageview }
  | { kind: "event"; ts: string; ev: VisitorEvent };

const OUTCOME_LABEL = { read: "Read", skim: "Skimmed", left_early: "Left early" } as const;

function buildTimeline(pageviews: VisitorPageview[], events: VisitorEvent[]): TimelineItem[] {
  const eventsByPv = new Map<string, VisitorEvent[]>();
  const orphans: VisitorEvent[] = [];
  for (const ev of events) {
    if (ev.pageviewId) {
      const list = eventsByPv.get(ev.pageviewId) ?? [];
      list.push(ev);
      eventsByPv.set(ev.pageviewId, list);
    } else {
      orphans.push(ev);
    }
  }

  const items: TimelineItem[] = [];
  let prevTs: number | null = null;
  let session = 0;
  for (const pv of pageviews) {
    const ts = Date.parse(pv.ts);
    if (prevTs === null || ts - prevTs >= SESSION_GAP_MS) {
      session += 1;
      items.push({ kind: "session", ts: pv.ts, index: session, gapMs: prevTs === null ? null : ts - prevTs });
      items.push({ kind: "arrival", ts: pv.ts, pv });
    }
    items.push({ kind: "view", ts: pv.ts, pv });
    for (const ev of eventsByPv.get(pv.id) ?? []) items.push({ kind: "event", ts: ev.ts, ev });
    prevTs = ts;
  }
  for (const ev of orphans) items.push({ kind: "event", ts: ev.ts, ev });
  return items;
}

function formatGap(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`;
}

export default async function DashboardVisitorPage({ searchParams }: VisitorPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const hash = firstParam(params.id);
  const days = clampDays(firstParam(params.days));
  if (!isVisitorHash(hash)) {
    notFound();
  }

  const sites = await listDashboardSites();
  const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0];
  if (!activeSite) {
    notFound();
  }
  const detail = await getVisitorDetail(activeSite.id, hash);
  if (!detail) {
    notFound();
  }

  const { pageviews, events } = detail;
  const engagedMs = pageviews.reduce((acc, pv) => acc + pv.engagedMs, 0);
  const reads = pageviews.filter((pv) => pv.outcome === "read").length;
  const articles = pageviews.filter((pv) => pv.outcome !== null).length;
  const timeline = buildTimeline(pageviews, events);
  const sessions = timeline.filter((t) => t.kind === "session").length;
  const articleHref = (path: string) =>
    `/dashboard/article?site=${encodeURIComponent(activeSite.id)}&path=${encodeURIComponent(path)}&days=${days}`;

  return (
    <>
      <PageToolbar
        eyebrow={
          <Link
            href={`/dashboard/visitors?site=${encodeURIComponent(activeSite.id)}&days=${days}`}
            className="okur-back"
          >
            <ArrowLeft size={12} aria-hidden="true" /> Visitors
          </Link>
        }
        title={visitorName(hash)}
        showDays={false}
      />

      <div className="okur-profile">
        <aside className="okur-profile-card">
          <div className="okur-profile-top">
            <VisitorAvatar hash={hash} size={74} />
            <div className="okur-profile-id">
              <span className="okur-visitor-code">{visitorCode(hash)}</span>
              <span className="okur-muted">{formatLongDay(pageviews[0]!.ts)}</span>
            </div>
          </div>

          <dl className="okur-profile-ledger">
            <div>
              <dt>Location</dt>
              <dd>
                <CountryFlag code={detail.country} />
                {countryName(detail.country)}
              </dd>
            </div>
            <div>
              <dt>Device</dt>
              <dd>
                <DeviceIcon device={detail.device} />
                {deviceLabel(detail.device)}
              </dd>
            </div>
            <div>
              <dt>System</dt>
              <dd>
                <OsIcon os={detail.os} />
                {detail.os}
              </dd>
            </div>
            <div>
              <dt>Browser</dt>
              <dd>
                <BrowserIcon browser={detail.browser} />
                {detail.browser}
              </dd>
            </div>
            <div>
              <dt>First entry</dt>
              <dd>
                <SourceIcon source={pageviews[0]!.source} />
                {pageviews[0]!.source}
              </dd>
            </div>
          </dl>

          <dl className="okur-profile-stats">
            <div>
              <dt>Pages</dt>
              <dd>{pageviews.length}</dd>
            </div>
            <div>
              <dt>Sessions</dt>
              <dd>{sessions}</dd>
            </div>
            <div>
              <dt>Engaged</dt>
              <dd>{formatDuration(engagedMs)}</dd>
            </div>
            <div>
              <dt>Articles read</dt>
              <dd>
                {reads}
                <span className="okur-muted"> / {articles}</span>
              </dd>
            </div>
            <div>
              <dt>Events</dt>
              <dd>{events.length}</dd>
            </div>
          </dl>

          <p className="okur-profile-note">
            <RotateCcw size={12} aria-hidden="true" />
            This ID lives for one UTC day. No cookies, no IP address, no name or email: only what
            this visitor did on the site that day.
          </p>
        </aside>

        <section className="okur-timeline okur-timeline-connected" aria-label="Activity">
          <ol>
            {timeline.map((item, i) => {
              if (item.kind === "session") {
                return (
                  <li key={`s-${i}`} className="okur-tl-session">
                    <span>Session {item.index}</span>
                    {item.gapMs !== null && (
                      <span className="okur-muted">after {formatGap(item.gapMs)} away</span>
                    )}
                  </li>
                );
              }
              if (item.kind === "arrival") {
                const pv = item.pv;
                const campaign = [pv.utmSource, pv.utmMedium, pv.utmCampaign].filter(Boolean).join(" / ");
                return (
                  <li key={`a-${i}`} className="okur-tl-item">
                    <span className="okur-tl-icon" data-tone="arrival">
                      <LogIn size={14} aria-hidden="true" />
                    </span>
                    <div className="okur-tl-body">
                      <div className="okur-tl-line">
                        {pv.source === DIRECT_SOURCE ? (
                          <>Arrived directly</>
                        ) : (
                          <>
                            Arrived from
                            <span className="okur-chip">
                              <SourceIcon source={pv.source} />
                              {pv.source}
                            </span>
                          </>
                        )}
                        {campaign && <span className="okur-chip okur-chip-mono">utm {campaign}</span>}
                      </div>
                    </div>
                    <time className="okur-tl-time">{formatTime(item.ts)}</time>
                  </li>
                );
              }
              if (item.kind === "view") {
                const pv = item.pv;
                return (
                  <li key={`v-${i}`} className="okur-tl-item">
                    <span
                      className="okur-tl-icon"
                      data-tone={pv.outcome ?? "view"}
                    >
                      <Eye size={14} aria-hidden="true" />
                    </span>
                    <div className="okur-tl-body">
                      <div className="okur-tl-line">
                        Viewed
                        <Link href={articleHref(pv.path)} className="okur-chip okur-chip-link">
                          {pv.title ? (
                            <>
                              <span className="okur-serif">{pv.title}</span>
                              <span className="okur-mono okur-muted" style={{ fontSize: "0.72rem" }}>
                                {pv.path}
                              </span>
                            </>
                          ) : (
                            <span className="okur-mono">{pv.path}</span>
                          )}
                        </Link>
                        {pv.outcome && (
                          <span className="okur-outcome-tag" data-outcome={pv.outcome}>
                            {OUTCOME_LABEL[pv.outcome]}
                          </span>
                        )}
                      </div>
                      <div className="okur-tl-meta">
                        <span>engaged {formatDuration(pv.engagedMs)}</span>
                        <span>scrolled {pv.maxScroll}%</span>
                        {pv.words ? <span>{pv.words.toLocaleString()} words</span> : null}
                      </div>
                    </div>
                    <time className="okur-tl-time">{formatTime(item.ts)}</time>
                  </li>
                );
              }
              const ev = item.ev;
              const props = Object.entries(ev.props);
              return (
                <li key={`e-${i}`} className="okur-tl-item">
                  <span className="okur-tl-icon" data-tone="event">
                    <MousePointerClick size={14} aria-hidden="true" />
                  </span>
                  <div className="okur-tl-body">
                    {props.length > 0 ? (
                      <details className="okur-tl-details">
                        <summary className="okur-tl-line">
                          Triggered event
                          <span className="okur-chip okur-chip-mono">{ev.name}</span>
                          <span className="okur-muted">
                            {props.length} {props.length === 1 ? "parameter" : "parameters"}
                          </span>
                        </summary>
                        <dl className="okur-props">
                          {props.map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>{typeof v === "string" ? v : JSON.stringify(v)}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    ) : (
                      <div className="okur-tl-line">
                        Triggered event
                        <span className="okur-chip okur-chip-mono">{ev.name}</span>
                      </div>
                    )}
                  </div>
                  <time className="okur-tl-time">{formatTime(item.ts)}</time>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}
