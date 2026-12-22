// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { hasWriteDatabase, listSitesAnyPool, upsertSite } from "@/db/sites";
import { isDashboardEnabled } from "@/lib/dashboard-guard";
import { validateSiteInput } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  if (!isDashboardEnabled()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  try {
    const sites = await listSitesAnyPool();
    return NextResponse.json(
      {
        sites,
        writable: hasWriteDatabase(),
        collectorHost: process.env.OKUR_COLLECTOR_HOST?.trim() || null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database unavailable.";
    return NextResponse.json(
      { error: "database_error", message },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isDashboardEnabled()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (!hasWriteDatabase()) {
    return NextResponse.json(
      {
        error: "read_only_mode",
        message:
          "Dashboard is running in read-only mode (DATABASE_URL is not set). Configure DATABASE_URL or run `pnpm site:add` to create or update sites.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "invalid_shape", message: "Expected a JSON object." }, { status: 400 });
  }

  const rec = body as Record<string, unknown>;
  const validated = validateSiteInput({
    id: rec.id,
    name: rec.name,
    domains: rec.domains,
    config: rec.config,
    readingWpm: rec.readingWpm,
    sections: rec.sections,
    articlePrefixes: rec.articlePrefixes,
  });

  if (!validated.ok) {
    return NextResponse.json(
      { error: "validation_error", message: validated.error },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const result = await upsertSite(validated.site);
    return NextResponse.json(result, {
      status: result.created ? 201 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save site.";
    return NextResponse.json(
      { error: "database_error", message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
