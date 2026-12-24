// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { Face, Facts, markOf, Swatch, type Mark } from "@/components/dashboard/bits";
import { DayLine } from "@/components/dashboard/DayLine";
import { EmptySitePage } from "@/components/dashboard/EmptySitePage";
import { KindTabs } from "@/components/dashboard/KindTabs";
import { PageBar } from "@/components/dashboard/PageBar";
import { QuickLink } from "@/components/dashboard/QuickLink";
import { RowKeys } from "@/components/dashboard/RowKeys";
import { Sky } from "@/components/dashboard/Sky";
import {
  clampDays,
  getVisitorsPage,
  listDashboardSites,
  normalizeSectionFilter,
  normalizeVisitorKind,
  siteHasVisits,
  VISITORS_PAGE_SIZE,
  type VisitorCard,
  type VisitorPageStep,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import {
  countOf,
  countryName,
  firstParam,
  formatChange,
  formatLongDay,
  formatNumber,
  formatTime,
  formatWindow,
  pct,
  WINDOW_LABELS,
} from "@/lib/format";
import { ENOUGH_VIEWS, pointsText } from "@/lib/overview-copy";
import { formatDuration } from "@/lib/reading";
import { sourceLabel } from "@/lib/sources";
import { visitorCode, visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

interface VisitorsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const KEYS: Array<[Mark, string]> = [
  ["r", "read"],
  ["s", "skimmed"],
  ["l", "left early"],
  ["p", "other page"],
];
const MARKS = 9;

export default async function DashboardVisitorsPage({ searchParams }: VisitorsPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const days = clampDays(firstParam(params.days));
  const kind = normalizeVisitorKind(firstParam(params.kind));
  const show = Number(firstParam(params.show)) || VISITORS_PAGE_SIZE;

  const sites = await listDashboardSites();
  const site = sites.find((s) => s.id === requestedSite) ?? sites[0];
  if (!site) notFound();
  const section = normalizeSectionFilter(firstParam(params.section), site.config.sections);
  const data = await getVisitorsPage(site.id, days, section, kind, show);
  if (!data) notFound();
  if (data.totals.visitors === 0 && !(await siteHasVisits(site.id))) return <EmptySitePage site={site} />;

  const nowMs = Date.now();
  const { totals, previous, cards, line } = data;
  const share = pct(totals.readers, totals.visitors);
  const shareBefore = pct(previous.readers, previous.visitors);
  const counts = { all: totals.visitors, readers: totals.readers, events: totals.withEvents };
  const href = (hash: string) =>
    `/dashboard/visitor?site=${encodeURIComponent(site.id)}&id=${hash}&days=${days}`;

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const yesterday = new Date(nowMs - 86_400_000).toISOString().slice(0, 10);
  const dayName = (day: string) =>
    day === today ? "Today" : day === yesterday ? "Yesterday" : formatLongDay(`${day}T00:00:00Z`);

  const groups: Array<{ name: string; total: number; cards: VisitorCard[] }> = [];
  for (const card of cards) {
    const day = card.lastTs.slice(0, 10);
    const name = card.live ? "Here now" : dayName(day);
    const last = groups[groups.length - 1];
    if (last?.name === name) last.cards.push(card);
    else groups.push({ name, total: data.perDay[day] ?? 0, cards: [card] });
  }
  const here = groups[0];
  if (here?.name === "Here now") here.total = here.cards.length;

  const more = new URLSearchParams({ site: site.id, days: String(days), show: String(cards.length + VISITORS_PAGE_SIZE) });
  if (section !== "all") more.set("section", section);
  if (kind !== "all") more.set("kind", kind);

  return (
    <main id="main">
      <Sky page="visitors" />
      <PageBar
        when={formatWindow(days, nowMs)}
        days={days}
        section={section}
        sections={site.config.sections}
        exportKind="visitors"
      />
      <section className="lede">
        <div>
          <h1 className="title">
            {totals.visitors > 0
              ? `${share}% of visitors read something to the end.`
              : `Nobody came by in the last ${WINDOW_LABELS[days]}.`}
          </h1>
          <p>
            A name lasts one UTC day. Whoever comes back tomorrow gets a new one and is counted again.
          </p>
        </div>
        <Facts
          items={[
            {
              label: "Visitors",
              value: formatNumber(totals.visitors),
              note: formatChange(totals.visitors, previous.visitors),
            },
            {
              label: "Read something",
              value: formatNumber(totals.readers),
              note:
                previous.visitors < ENOUGH_VIEWS
                  ? ""
                  : share === shareBefore
                    ? "same share as before"
                    : `${pointsText(share - shareBefore)} ${share > shareBefore ? "more" : "less"}`,
            },
            {
              label: "Pages each",
              value: (totals.pages / Math.max(1, totals.visitors)).toFixed(1),
              note: "on average",
            },
            { label: "Here now", value: formatNumber(totals.hereNow), note: "last 5 minutes" },
          ]}
        />
      </section>

      {line && line.people.length > 0 && (
        <section>
          <div className="head wide">
            <h2>
              {line.day === today ? `Today until ${formatTime(nowMs)} UTC` : dayName(line.day)}, hour by hour
            </h2>
            <p className="cap">
              Whoever read something to the end is below the ground. Everybody else stayed on the surface.
            </p>
          </div>
          <DayLine
            hours={line.day === today ? Math.max(6, new Date(nowMs).getUTCHours() + 1) : 24}
            people={line.people.map((p) => ({ ...p, name: visitorName(p.hash), href: href(p.hash) }))}
          />
        </section>
      )}

      <div className="head wide">
        <KindTabs kind={kind} counts={counts} />
        <div className="legend keys">
          {KEYS.map(([mark, label]) => (
            <span key={mark}>
              <Swatch mark={mark} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <section className="folk">
        <RowKeys rows=".folk .one" />
        {groups.map((group) => (
          <div key={group.name}>
            <h3>
              {group.name}
              <small>{countOf(group.total, "visitor")}</small>
            </h3>
            <ol>
              {group.cards.map((card) => (
                <li key={card.hash}>
                  <Visitor card={card} href={href(card.hash)} nowMs={nowMs} />
                </li>
              ))}
            </ol>
          </div>
        ))}
        {cards.length === 0 ? (
          <p className="none">
            {totals.visitors > 0
              ? "No visitor matches this. Choose Everyone to see them all."
              : "Try a longer window or another part of the site."}
          </p>
        ) : (
          <div className="more">
            <p>
              Showing {formatNumber(cards.length)} of {formatNumber(counts[kind])}
            </p>
            {cards.length < counts[kind] && (
              <QuickLink className="btn hollow" href={`/dashboard/visitors?${more.toString()}`} scroll={false} replace>
                Show {VISITORS_PAGE_SIZE} more
              </QuickLink>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function did(page: VisitorPageStep, nowMs: number): React.ReactNode {
  const name = page.title ?? page.path;
  const title = <b>{page.outcome ? `“${name}”` : name}</b>;
  if (page.open) {
    const minutes = Math.max(0, Math.round((nowMs - Date.parse(page.ts)) / 60_000));
    return (
      <>
        Opened {title} {minutes === 0 ? "just now" : `${countOf(minutes, "minute")} ago`}
      </>
    );
  }
  if (!page.outcome) return <>Looked at {title}</>;
  if (page.outcome === "left_early") {
    return (
      <>
        Left {title} after {formatDuration(page.engagedMs)}
      </>
    );
  }
  return (
    <>
      {page.outcome === "read" ? "Read" : "Skimmed"} {title} in {formatDuration(page.engagedMs)}
    </>
  );
}

const WEIGHT = { read: 0, skim: 1, left_early: 2 } as const;

/** The page worth telling: the one open now, or the best outcome, or the longest stay. */
function leadPage(pages: VisitorPageStep[]): VisitorPageStep {
  const last = pages[pages.length - 1]!;
  if (last.open) return last;
  const weight = (p: VisitorPageStep) => (p.outcome ? WEIGHT[p.outcome] : 3);
  return [...pages].sort((a, b) => weight(a) - weight(b) || b.engagedMs - a.engagedMs)[0]!;
}

function Visitor({ card, href, nowMs }: { card: VisitorCard; href: string; nowMs: number }) {
  const others = card.pages.length - 1;
  return (
    <QuickLink className="one" href={href}>
      <Face hash={card.hash} read={card.pages.some((p) => p.outcome === "read")} />
      <div className="id">
        <b>{visitorName(card.hash)}</b>
        <small>{visitorCode(card.hash)}</small>
      </div>
      <div className="did">
        <p>
          {card.pages.length > 0 && did(leadPage(card.pages), nowMs)}
          {others > 0 && `, and ${countOf(others, "more page")}`}
        </p>
        {card.events.length > 0 && (
          <p className="ev">
            {card.events.slice(0, 3).join(", ")}
            {card.events.length > 3 && ` and ${card.events.length - 3} more`}
          </p>
        )}
      </div>
      <div className="trail" aria-hidden="true">
        {card.pages.slice(0, MARKS).map((p, i) => (
          <Swatch key={i} mark={markOf(p.outcome, p.open)} />
        ))}
        {card.pages.length > MARKS && <small>+{card.pages.length - MARKS}</small>}
      </div>
      <div className="of">
        <span>{sourceLabel(card.source)}</span>
        <small>
          {countryName(card.country)}, {card.browser} on {card.os}
        </small>
      </div>
      <div className="at">
        <span>{formatTime(card.lastTs)}</span>
        <small>{card.live && card.engagedMs === 0 ? "just arrived" : formatDuration(card.engagedMs)}</small>
      </div>
    </QuickLink>
  );
}
