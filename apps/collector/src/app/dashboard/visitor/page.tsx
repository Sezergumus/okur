// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { Face, Facts, markOf, Swatch, type Mark } from "@/components/dashboard/bits";
import {
  BrowserIcon,
  CountryFlag,
  DeviceIcon,
  deviceLabel,
  OsIcon,
  SourceIcon,
} from "@/components/dashboard/icons";
import { PageBar } from "@/components/dashboard/PageBar";
import { QuickLink } from "@/components/dashboard/QuickLink";
import { Shafts, type ShaftEntry } from "@/components/dashboard/Shafts";
import { Sky } from "@/components/dashboard/Sky";
import {
  clampDays,
  getVisitorDetail,
  listDashboardSites,
  type VisitorDetailData,
  type VisitorEvent,
  type VisitorPageview,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { countOf, countryName, firstParam, formatLongDay, formatNumber, formatTime } from "@/lib/format";
import { formatDuration } from "@/lib/reading";
import { DIRECT_SOURCE, sourceLabel } from "@/lib/sources";
import { isVisitorHash, visitorCode, visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

/** The same pause that starts a new visit in the overview. */
const AWAY_MS = 30 * 60_000;
/** More shafts than this would be too thin to read; the story below has every page. */
const SHAFTS = 12;

interface VisitorPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface Line {
  time?: string;
  mark?: Mark;
  text: React.ReactNode;
  note?: string;
  props?: Array<[string, unknown]>;
}

const DID = { read: "Read", skim: "Skimmed", left_early: "Left" } as const;

export default async function DashboardVisitorPage({ searchParams }: VisitorPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const hash = firstParam(params.id);
  const days = clampDays(firstParam(params.days));
  if (!isVisitorHash(hash)) notFound();

  const sites = await listDashboardSites();
  const site = sites.find((s) => s.id === requestedSite) ?? sites[0];
  if (!site) notFound();
  const detail = await getVisitorDetail(site.id, hash);
  const first = detail?.pageviews[0];
  if (!detail || !first) notFound();

  const { pageviews } = detail;
  const articles = pageviews.filter((p) => p.outcome !== null).length;
  const reads = pageviews.filter((p) => p.outcome === "read").length;
  const engagedMs = pageviews.reduce((sum, p) => sum + p.engagedMs, 0);
  const live = pageviews[pageviews.length - 1]!.open;
  const { shafts, story, visits } = tell(
    detail,
    (path) => `/dashboard/article?site=${encodeURIComponent(site.id)}&path=${encodeURIComponent(path)}&days=${days}`
  );
  const campaign = [first.utmCampaign, first.utmSource, first.utmMedium].filter(Boolean).join(", ");
  const known: Array<[string, React.ReactNode, React.ReactNode?]> = [
    ["Country", countryName(detail.country), <CountryFlag key="i" code={detail.country} />],
    ["Device", deviceLabel(detail.device), <DeviceIcon key="i" device={detail.device} />],
    ["System", detail.os, <OsIcon key="i" os={detail.os} />],
    ["Browser", detail.browser, <BrowserIcon key="i" browser={detail.browser} />],
    ["Came from", sourceLabel(first.source), <SourceIcon key="i" source={first.source} />],
    ...(campaign ? [["Campaign", campaign] as [string, React.ReactNode]] : []),
    ["Code for the day", <code key="c">{visitorCode(hash)}</code>],
  ];

  return (
    <main id="main">
      <Sky page="visitor" />
      <PageBar
        when={`${formatLongDay(first.ts)}, UTC`}
        back={{ href: `/dashboard/visitors?site=${encodeURIComponent(site.id)}&days=${days}`, label: "Visitors" }}
      />
      <section className="lede person">
        <div className="portrait">
          <Face hash={hash} read={reads > 0} />
          <div>
            <h1 className="title">{visitorName(hash)}</h1>
            <p>
              {first.source === DIRECT_SOURCE ? "Came directly" : `Came from ${first.source}`} at {formatTime(first.ts)}
              {live ? (
                <>
                  {" "}
                  and is <b>still here</b>.
                </>
              ) : articles === 0 ? (
                " and opened no article."
              ) : reads === 0 ? (
                ". No article was read to the end."
              ) : (
                <>
                  {" "}
                  and read{" "}
                  <b>
                    {reads === articles
                      ? articles === 1
                        ? "one article"
                        : `all ${articles} articles`
                      : `${reads} of ${articles} articles`}
                  </b>{" "}
                  to the end.
                </>
              )}
            </p>
          </div>
        </div>
        <Facts
          items={[
            { label: "Pages", value: formatNumber(pageviews.length) },
            { label: "Visits", value: formatNumber(visits), note: "that day" },
            {
              label: "Time reading",
              value: engagedMs > 0 ? formatDuration(engagedMs) : live ? "Not yet" : "0s",
              note: engagedMs > 0 || !live ? "tab in view" : "page still open",
            },
            {
              label: "Read",
              value: articles > 0 ? `${reads} of ${articles}` : "0",
              note: articles === 1 ? "article" : "articles",
            },
          ]}
        />
      </section>

      <div className="head wide">
        <h2>How far down they went</h2>
        <p className="cap wide-only">
          Depth is how much of the page they scrolled.
          {pageviews.length > SHAFTS && ` The first ${SHAFTS} pages.`}
        </p>
        <p className="cap narrow-only">A longer bar means they scrolled further.</p>
      </div>
      <Shafts items={shafts} deep={pageviews.length === 1 && live ? 150 : 250} columnWidth={250} foot={96} />

      <div className="two">
        <section>
          <div className="head">
            <h2>What happened</h2>
          </div>
          <ol className="story">
            {story.map((line, i) => (
              <li key={i}>
                <time>{line.time}</time>
                {line.mark ? <Swatch mark={line.mark} /> : <i className="dot" />}
                <div>
                  <p>{line.text}</p>
                  {line.note && <small>{line.note}</small>}
                  {line.props && line.props.length > 0 && (
                    <dl className="props">
                      {line.props.map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <div className="head">
            <h2>What Okur knows</h2>
          </div>
          <dl className="knows">
            {known.map(([label, value, icon]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {icon}
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="rest">
            No cookies, no IP address, no name or email. At midnight UTC this name expires, and
            tomorrow&apos;s visits cannot be joined to it.
          </p>
        </section>
      </div>
    </main>
  );
}

function away(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest > 0 ? ` ${rest} min` : ""}`;
}

/** Turns the page views of one day into the shafts and the lines under them. */
function tell(
  { pageviews, events }: VisitorDetailData,
  articleHref: (path: string) => string
): { shafts: ShaftEntry[]; story: Line[]; visits: number } {
  const byPage = new Map<string | null, VisitorEvent[]>();
  const pages = new Set(pageviews.map((p) => p.id));
  for (const event of events) {
    const key = event.pageviewId && pages.has(event.pageviewId) ? event.pageviewId : null;
    byPage.set(key, [...(byPage.get(key) ?? []), event]);
  }
  const eventLine = (e: VisitorEvent): Line => ({
    time: formatTime(e.ts),
    text: <b>{e.name}</b>,
    props: Object.entries(e.props),
  });

  const shafts: ShaftEntry[] = [];
  const story: Line[] = [];
  let visits = 0;
  let drawn = 0;
  let before: number | null = null;
  for (const page of pageviews) {
    const at = Date.parse(page.ts);
    if (before === null || at - before >= AWAY_MS) {
      visits += 1;
      if (before !== null) {
        const gap = away(at - before);
        if (drawn < SHAFTS) shafts.push({ gap: `${gap} away` });
        story.push({ text: `Came back after ${gap}` });
      }
      const campaign = [page.utmCampaign, page.utmSource, page.utmMedium].filter(Boolean).join(", ");
      story.push({
        time: formatTime(page.ts),
        text: page.source === DIRECT_SOURCE ? "Arrived directly" : `Arrived from ${page.source}`,
        note: campaign ? `Campaign ${campaign}` : undefined,
      });
    }
    before = at;

    const own = byPage.get(page.id) ?? [];
    if (drawn < SHAFTS) {
      drawn += 1;
      shafts.push({
        above: formatTime(page.ts),
        title: page.title ?? page.path,
        below: own[0]?.name,
        href: articleHref(page.path),
        kind: page.outcome === "read" ? "r" : page.outcome === "skim" ? "s" : page.outcome ? "l" : "p",
        width: 1,
        depth: page.open ? 0.35 : page.maxScroll / 100,
        figure: page.open ? "still open" : formatDuration(page.engagedMs),
        foot: page.open
          ? undefined
          : page.outcome === "read"
            ? "read"
            : page.outcome === "skim"
              ? "skimmed to the end"
              : `${page.maxScroll}% scrolled`,
        open: page.open,
      });
    }
    story.push(pageLine(page, articleHref(page.path)), ...own.map(eventLine));
  }
  story.push(...(byPage.get(null) ?? []).map(eventLine));
  return { shafts, story, visits };
}

function pageLine(page: VisitorPageview, href: string): Line {
  const name = page.title ?? page.path;
  const title = (
    <QuickLink href={href}>
      <b>{page.words ? `“${name}”` : name}</b>
    </QuickLink>
  );
  const line = { time: formatTime(page.ts), mark: markOf(page.outcome, page.open) };
  if (page.open) {
    return { ...line, text: <>Opened {title}</>, note: "Time and depth arrive when they leave the page" };
  }
  const note = `${page.maxScroll}% scrolled${page.words ? `, ${countOf(page.words, "word")}` : ""}`;
  if (!page.outcome) {
    return { ...line, text: <>Looked at {title}</>, note: `${note}, ${formatDuration(page.engagedMs)}` };
  }
  return {
    ...line,
    text: (
      <>
        {DID[page.outcome]} {title} {page.outcome === "left_early" ? "after" : "in"} {formatDuration(page.engagedMs)}
      </>
    ),
    note,
  };
}
