// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { hasWriteDatabase, revokeSiteShareToken, rotateSiteShareToken } from "@/db/sites";
import { enforceDashboardApiAccess } from "@/lib/dashboard-session";
import { SITE_ID_RE } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const denied = await enforceDashboardApiAccess();
  if (denied) return denied;

  if (!hasWriteDatabase()) {
    return NextResponse.json(
      {
        error: "read_only_mode",
        message: "Managing public share links requires DATABASE_URL.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "Invalid JSON body." }, { status: 400 });
  }

  const rec = (body && typeof body === "object" && !Array.isArray(body)
    ? body
    : {}) as Record<string, unknown>;
  const siteId = typeof rec.siteId === "string" ? rec.siteId.trim().toLowerCase() : "";
  const action = rec.action === "revoke" ? "revoke" : "rotate";

  if (!SITE_ID_RE.test(siteId)) {
    return NextResponse.json({ error: "invalid_site_id", message: "Invalid site ID." }, { status: 400 });
  }

  try {
    if (action === "revoke") {
      const updated = await revokeSiteShareToken(siteId);
      if (!updated) {
        return NextResponse.json({ error: "site_not_found", message: "Site not found." }, { status: 404 });
      }
      return NextResponse.json(
        { siteId, shareToken: null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const token = await rotateSiteShareToken(siteId);
    if (!token) {
      return NextResponse.json({ error: "site_not_found", message: "Site not found." }, { status: 404 });
    }
    return NextResponse.json(
      { siteId, shareToken: token },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update share link.";
    return NextResponse.json(
      { error: "database_error", message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
