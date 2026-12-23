// SPDX-License-Identifier: AGPL-3.0-only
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
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import { VisitorAvatar } from "@/components/dashboard/VisitorAvatar";
import { VisitorsTable, type RenderedVisitorRow } from "@/components/dashboard/VisitorsTable";
import {
  clampDays,
  getVisitorsList,
  listDashboardSites,
  normalizeSectionFilter,
} from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { countryName, firstParam, formatDay, formatTime } from "@/lib/format";
import { formatDuration } from "@/lib/reading";
import { visitorCode, visitorName } from "@/lib/visitor";

export const dynamic = "force-dynamic";

interface VisitorsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardVisitorsPage({ searchParams }: VisitorsPageProps) {
  await requireDashboardPageAccess();

  const params = await searchParams;
  const requestedSite = firstParam(params.site);
  const days = clampDays(firstParam(params.days));
  const rawSection = firstParam(params.section);

  const sites = await listDashboardSites();
  if (sites.length === 0) {
    notFound();
  }
  const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0]!;
  const section = normalizeSectionFilter(rawSection, activeSite.config.sections);
  const data = await getVisitorsList(activeSite.id, days, section);
  if (!data) {
    notFound();
  }

  const rows: RenderedVisitorRow[] = data.visitors.map((v) => {
    const href = `/dashboard/visitor?site=${encodeURIComponent(activeSite.id)}&id=${v.hash}&days=${days}`;
    return {
      hash: v.hash,
      reads: v.reads,
      events: v.events,
      lastTs: v.lastTs,
      href,
      cells: (
        <>
          <td>
            <Link href={href} className="okur-visitor-cell">
              <VisitorAvatar hash={v.hash} size={36} />
              <span className="okur-visitor-text">
                <span className="okur-visitor-name">
                  {visitorName(v.hash)}
                  <span className="okur-visitor-code">{visitorCode(v.hash)}</span>
                </span>
                <span className="okur-visitor-meta">
                  <span title={countryName(v.country)}>
                    <CountryFlag code={v.country} />
                    {countryName(v.country)}
                  </span>
                  <span>
                    <DeviceIcon device={v.device} />
                    {deviceLabel(v.device)}
                  </span>
                  <span>
                    <OsIcon os={v.os} />
                    {v.os}
                  </span>
                  <span>
                    <BrowserIcon browser={v.browser} />
                    {v.browser}
                  </span>
                </span>
              </span>
            </Link>
          </td>
          <td className="opt">
            <span className="okur-inline-icon">
              <SourceIcon source={v.source} />
              {v.source}
            </span>
          </td>
          <td className="opt">
            <span className="okur-mono okur-truncate">{v.entryPath}</span>
          </td>
          <td className="num">
            {v.views}
            {v.events > 0 && <span className="okur-muted"> +{v.events} ev</span>}
          </td>
          <td className="num opt">
            {v.reads > 0 ? <span className="okur-mark">{v.reads}</span> : "–"}
          </td>
          <td className="num opt">{formatDuration(v.engagedMs)}</td>
          <td className="num">
            <span className="okur-when">
              <span>{formatDay(v.lastTs)}</span>
              <span className="okur-muted">{formatTime(v.lastTs)}</span>
            </span>
          </td>
        </>
      ),
    };
  });

  return (
    <>
      <PageToolbar
        eyebrow="Daily visitors"
        title="Visitors"
        days={days}
        section={section}
        sections={activeSite.config.sections}
        showSection
        exportKind="visitors"
      />

      <VisitorsTable rows={rows} />
    </>
  );
}
