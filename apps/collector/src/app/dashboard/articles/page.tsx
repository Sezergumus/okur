// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import { PagesTable } from "@/components/dashboard/PagesTable";
import { clampDays, getArticlesList, listDashboardSites } from "@/db/dashboard";
import { isDashboardEnabled } from "@/lib/dashboard-guard";
import { firstParam } from "@/lib/format";
import { READ_FRACTION } from "@/lib/reading";

export const dynamic = "force-dynamic";

interface ArticlesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardArticlesPage({ searchParams }: ArticlesPageProps) {
  if (!isDashboardEnabled()) {
    notFound();
  }

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const days = clampDays(firstParam(params.days));

  const sites = await listDashboardSites();
  if (sites.length === 0) {
    notFound();
  }
  const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0]!;
  const data = await getArticlesList(activeSite.id, days);
  if (!data) {
    notFound();
  }
  const readingWpm = activeSite.config.readingWpm;

  return (
    <>
      <PageToolbar
        eyebrow="Reading ledger"
        title="Articles"
        days={days}
        exportKind="articles"
      />

      <section className="okur-block">
        <div className="okur-block-head">
          <h2 className="okur-block-title">
            Tracked posts <span className="okur-count">{data.articles.length}</span>
          </h2>
          <span className="okur-block-note">
            Read = reached the end and engaged at least {Math.round(READ_FRACTION * 100)}% of the
            time a {readingWpm} wpm reader needs. <kbd className="okur-kbd">J</kbd>{" "}
            <kbd className="okur-kbd">K</kbd> to move, <kbd className="okur-kbd">Enter</kbd> to open.
          </span>
        </div>
        <PagesTable siteId={activeSite.id} days={days} pages={data.articles} />
      </section>
    </>
  );
}
