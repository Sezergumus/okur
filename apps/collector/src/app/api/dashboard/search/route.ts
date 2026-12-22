// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { getCommandPaletteItems, listDashboardSites } from "@/db/dashboard";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  if (!isDashboardEnabled()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  try {
    const url = new URL(request.url);
    const requestedSite = url.searchParams.get("site");
    const sites = await listDashboardSites();
    const activeSite = sites.find((s) => s.id === requestedSite) ?? sites[0];
    if (!activeSite) {
      return NextResponse.json({ pages: [] });
    }
    const pages = await getCommandPaletteItems(activeSite.id);
    return NextResponse.json(
      { siteId: activeSite.id, pages },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ pages: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
