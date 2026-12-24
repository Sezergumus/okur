// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { getCommandPaletteItems, getCommandPaletteVisitors, listDashboardSites } from "@/db/dashboard";
import { enforceDashboardApiAccess } from "@/lib/dashboard-session";
import { visitorCode, visitorName } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const denied = await enforceDashboardApiAccess();
  if (denied) return denied;

  try {
    const url = new URL(request.url);
    const requestedSite = url.searchParams.get("site");
    const sites = await listDashboardSites();
    const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0];
    if (!activeSite) {
      return NextResponse.json({ pages: [], visitors: [] });
    }
    const [pages, visitors] = await Promise.all([
      getCommandPaletteItems(activeSite.id),
      getCommandPaletteVisitors(activeSite.id),
    ]);
    return NextResponse.json(
      {
        siteId: activeSite.id,
        pages,
        visitors: visitors.map((v) => ({ ...v, name: visitorName(v.hash), code: visitorCode(v.hash) })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ pages: [], visitors: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
