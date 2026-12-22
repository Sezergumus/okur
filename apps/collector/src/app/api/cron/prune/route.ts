// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { DEFAULT_RETENTION_DAYS, parseRetentionDays, pruneOldAnalytics } from "@/db/prune";
import { timingSafeStringEqual } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function verifyCronSecret(request: Request): "missing" | "invalid" | "ok" {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return "missing";
  const auth = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!auth.startsWith(prefix)) return "invalid";
  const token = auth.slice(prefix.length).trim();
  if (!token) return "invalid";
  return timingSafeStringEqual(token, expected) ? "ok" : "invalid";
}

async function handlePrune(request: Request): Promise<NextResponse> {
  const authState = verifyCronSecret(request);
  if (authState === "missing") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (authState === "invalid") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const rawDays = url.searchParams.get("days") ?? process.env.OKUR_RETENTION_DAYS;
  const dryRun = url.searchParams.get("dry_run") === "1";
  const retentionDays = parseRetentionDays(rawDays ?? undefined, DEFAULT_RETENTION_DAYS);

  try {
    const result = await pruneOldAnalytics({ retentionDays, dryRun });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Prune failed.";
    return NextResponse.json(
      { error: "prune_failed", message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  return handlePrune(request);
}

// Vercel Cron invokes endpoints with GET + Authorization: Bearer $CRON_SECRET.
export async function GET(request: Request): Promise<NextResponse> {
  return handlePrune(request);
}
