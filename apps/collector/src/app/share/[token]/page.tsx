// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BarList } from "@/components/dashboard/BarList";
import { Facts } from "@/components/dashboard/bits";
import { Hint } from "@/components/dashboard/Hint";
import { GroundChart } from "@/components/dashboard/GroundChart";
import { CountryFlag, SourceIcon } from "@/components/dashboard/icons";
import { PageBar } from "@/components/dashboard/PageBar";
import { Sky } from "@/components/dashboard/Sky";
import { ThemeButton } from "@/components/dashboard/ThemeButton";
import { clampDays, getOverviewData } from "@/db/dashboard";
import { findSiteByShareToken } from "@/db/sites";
import { countryName, firstParam, formatChange, formatNumber, formatWindow } from "@/lib/format";
import { overviewFinding, overviewHeadline, pageRow } from "@/lib/overview-copy";
import { formatDuration } from "@/lib/reading";
import { sourceLabel } from "@/lib/sources";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared numbers | Okur Analytics",
  robots: { index: false, follow: false },
};

interface SharePageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Totals only. No visitor, no hash and no link into the panel may reach this page. */
export default async function PublicSharePage({ params, searchParams }: SharePageProps) {
  const { token } = await params;
  const days = clampDays(firstParam((await searchParams).days));

  let site;
  try {
    site = await findSiteByShareToken(token);
  } catch {
    notFound();
  }
  if (!site) notFound();
  const data = await getOverviewData(site.id, days, "all", {});
  if (!data) notFound();

  const { totals, previousTotals } = data;
  const pages = data.topPages.map(pageRow);
  const articles = pages.filter((p) => p.articleViews > 0);
  const others = pages.filter((p) => p.articleViews === 0);
  const empty = "No visits in this window.";

  return (
    <>
      <header className="top">
        <span className="wordmark">Okur</span>
        <p className="shared">Shared numbers for {site.domains[0] ?? site.name}</p>
        <div className="tools">
          <ThemeButton />
        </div>
      </header>
      <main id="main">
        <Sky page="share" />
        <PageBar when={formatWindow(days)} days={days} />
        <section className="lede">
          <div>
            <h1>{overviewHeadline(totals, previousTotals, days)}</h1>
            <p>{overviewFinding(data)}</p>
          </div>
          <Facts
            items={[
              {
                label: "Visitors",
                value: formatNumber(totals.visitors),
                note: formatChange(totals.visitors, previousTotals.visitors),
                title: "Counted once per UTC day, without cookies",
              },
              {
                label: "Views",
                value: formatNumber(totals.views),
                note: formatChange(totals.views, previousTotals.views),
              },
              {
                label: "Visits",
                value: formatNumber(totals.sessions),
                note:
                  totals.sessions > 0 ? `${(totals.views / totals.sessions).toFixed(1)} pages each` : "",
              },
              {
                label: "Median time",
                value: formatDuration(totals.medianEngagedMs),
                note: `${totals.medianScroll}% scrolled`,
              },
            ]}
          />
        </section>

        <GroundChart
          title="Reading over time"
          points={data.daily}
          hourly={days === 1}
          visitors={totals.visitors}
          views={totals.views}
          launches={data.launches}
        />

        <div className="two">
          <section>
            <div className="head">
              <h2>{articles.length > 0 || pages.length === 0 ? "What was read" : "What was opened"}</h2>
            </div>
            <BarList
              rows={articles.length > 0 ? articles : pages}
              look="outcome"
              sortable
              empty="No article views in this window."
            />
            {articles.length > 0 && others.length > 0 && (
              <p className="rest">
                Other pages:{" "}
                {others.slice(0, 5).map((p, i) => (
                  <span key={p.key}>
                    {i > 0 && ", "}
                    {p.name} <b>{formatNumber(p.views)}</b>
                  </span>
                ))}
              </p>
            )}
          </section>
          <section>
            <div className="head">
              <h2>Who sends readers</h2>
            </div>
            <BarList
              rows={data.sources.map((s) => ({ ...s, key: s.name, name: sourceLabel(s.name), icon: <SourceIcon source={s.name} /> }))}
              sortable
              empty={empty}
            />
          </section>
        </div>
        <section className="share-countries">
          <div className="head">
            <h2>Countries</h2>
          </div>
          <BarList
            rows={data.countries.map((c) => ({
              ...c,
              key: c.label,
              name: countryName(c.label),
              icon: <CountryFlag code={c.label} />,
            }))}
            empty={empty}
          />
        </section>
      </main>
      <footer>
        <p>
          Counted by <b>Okur</b> without cookies. No single visitor is shown here.
        </p>
      </footer>
      <Hint />
    </>
  );
}
