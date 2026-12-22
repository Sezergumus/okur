// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import {
  clampDays,
  getArticlesList,
  getOverviewData,
  getVisitorsList,
  listDashboardSites,
  normalizeOverviewFilters,
  normalizeSectionFilter,
} from "@/db/dashboard";
import { isDashboardEnabled } from "@/lib/dashboard-guard";
import { visitorCode, visitorName } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = typeof value === "string" ? value : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export async function GET(request: Request): Promise<NextResponse> {
  if (!isDashboardEnabled()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const sp = url.searchParams;
  const format = sp.get("format") === "csv" ? "csv" : "json";
  const kind = sp.get("kind") ?? "overview";
  const days = clampDays(sp.get("days") ?? undefined);
  const rawSection = sp.get("section") ?? undefined;
  const filters = normalizeOverviewFilters({
    source: sp.get("source") ?? undefined,
    utm_source: sp.get("utm_source") ?? undefined,
    utm_medium: sp.get("utm_medium") ?? undefined,
    utm_campaign: sp.get("utm_campaign") ?? undefined,
    country: sp.get("country") ?? undefined,
    device: sp.get("device") ?? undefined,
    browser: sp.get("browser") ?? undefined,
    os: sp.get("os") ?? undefined,
    event: sp.get("event") ?? undefined,
  });

  const sites = await listDashboardSites();
  const activeSite = sites.find((s) => s.id === sp.get("site")) ?? sites[0];
  if (!activeSite) {
    return NextResponse.json({ error: "no_sites" }, { status: 404 });
  }
  const section = normalizeSectionFilter(rawSection, activeSite.config.sections);

  const stamp = new Date().toISOString().slice(0, 10);
  const windowLabel = days === 1 ? "24h" : `${days}d`;

  if (kind === "articles") {
    const data = await getArticlesList(activeSite.id, days);
    if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

    if (format === "csv") {
      const csv = toCsv(
        [
          "path",
          "title",
          "visitors",
          "views",
          "median_engaged_ms",
          "words",
          "read_count",
          "skim_count",
          "left_early_count",
          "read_rate_pct",
        ],
        data.articles.map((a) => {
          const total = a.readCount + a.skimCount + a.leftEarlyCount;
          const readPct = total > 0 ? Math.round((a.readCount / total) * 100) : 0;
          return [
            a.path,
            a.title ?? "",
            a.visitors,
            a.views,
            a.medianEngagedMs,
            a.words ?? "",
            a.readCount,
            a.skimCount,
            a.leftEarlyCount,
            readPct,
          ];
        })
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="okur-${activeSite.id}-articles-${windowLabel}-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="okur-${activeSite.id}-articles-${windowLabel}-${stamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (kind === "visitors") {
    const data = await getVisitorsList(activeSite.id, days, section);
    if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

    if (format === "csv") {
      const csv = toCsv(
        [
          "visitor_code",
          "pseudonym",
          "source",
          "entry_path",
          "last_path",
          "views",
          "reads",
          "events",
          "engaged_ms",
          "country",
          "device",
          "browser",
          "os",
          "first_ts",
          "last_ts",
        ],
        data.visitors.map((v) => [
          visitorCode(v.hash),
          visitorName(v.hash),
          v.source,
          v.entryPath,
          v.lastPath,
          v.views,
          v.reads,
          v.events,
          v.engagedMs,
          v.country ?? "",
          v.device,
          v.browser,
          v.os,
          v.firstTs,
          v.lastTs,
        ])
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="okur-${activeSite.id}-visitors-${windowLabel}-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="okur-${activeSite.id}-visitors-${windowLabel}-${stamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const overview = await getOverviewData(activeSite.id, days, section, filters);
  if (!overview) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (format === "csv") {
    const csv = toCsv(
      [
        "path",
        "title",
        "visitors",
        "views",
        "median_engaged_ms",
        "words",
        "read_count",
        "skim_count",
        "left_early_count",
      ],
      overview.topPages.map((p) => [
        p.path,
        p.title ?? "",
        p.visitors,
        p.views,
        p.medianEngagedMs,
        p.words ?? "",
        p.readCount,
        p.skimCount,
        p.leftEarlyCount,
      ])
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="okur-${activeSite.id}-overview-${windowLabel}-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return new NextResponse(JSON.stringify(overview, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="okur-${activeSite.id}-overview-${windowLabel}-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
