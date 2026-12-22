// SPDX-License-Identifier: AGPL-3.0-only
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { POST as ingestPost } from "@/app/api/e/route";
import { getReadOnlyPool, getWritePool } from "@/db/client";
import { findSiteById } from "@/db/ingest";
import { getSiteLiveStatus, hasWriteDatabase } from "@/db/sites";
import { isDashboardEnabled } from "@/lib/dashboard-guard";
import { isLocalhostHost, SITE_ID_RE } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function buildProbeOrigin(domains: readonly string[]): string | null {
  const first = domains[0]?.trim().toLowerCase();
  if (!first) return null;
  if (first.startsWith("*.")) {
    return `https://verify.${first.slice(2)}`;
  }
  if (isLocalhostHost(first)) {
    return first === "::1" ? "http://[::1]:3000" : `http://${first}:3000`;
  }
  return `https://${first}`;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isDashboardEnabled()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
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
  const mode = rec.mode === "send_test" ? "send_test" : "check";

  if (!SITE_ID_RE.test(siteId)) {
    return NextResponse.json({ error: "invalid_site_id", message: "Invalid site ID." }, { status: 400 });
  }

  try {
    if (mode === "check") {
      const liveStatus = await getSiteLiveStatus(siteId);
      return NextResponse.json(
        { ok: true, mode: "check", liveStatus },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!hasWriteDatabase()) {
      const liveStatus = await getSiteLiveStatus(siteId);
      return NextResponse.json(
        {
          ok: false,
          mode: "send_test",
          error: "read_only_mode",
          message:
            "Sending a synthetic test hit requires DATABASE_URL. Use 'Check live traffic' after visiting your site with the script installed.",
          liveStatus,
        },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    const site = await findSiteById(siteId);
    if (!site) {
      return NextResponse.json({ error: "site_not_found", message: "Site not found." }, { status: 404 });
    }

    const probeOrigin = buildProbeOrigin(site.domains);
    if (!probeOrigin) {
      return NextResponse.json(
        { error: "no_domains", message: "Site has no configured domains to verify against." },
        { status: 400 }
      );
    }

    const probeId = crypto.randomUUID();
    const probePath = `/__okur_verify/${probeId.slice(0, 8)}`;
    const started = Date.now();

    const probeReq = new Request("http://localhost/api/e", {
      method: "POST",
      headers: {
        "content-type": "text/plain",
        origin: probeOrigin,
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "x-forwarded-for": "198.51.100.1",
      },
      body: JSON.stringify({
        t: "pv",
        s: siteId,
        id: probeId,
        p: probePath,
        ti: "Okur Verification Probe",
      }),
    });

    const ingestRes = await ingestPost(probeReq);
    const latencyMs = Date.now() - started;

    if (ingestRes.status !== 204) {
      let detail = `Collector responded with HTTP ${ingestRes.status}`;
      try {
        const errBody = (await ingestRes.json()) as { error?: string };
        if (errBody.error) detail = `${detail} (${errBody.error})`;
      } catch {
        // Ignore parse error.
      }
      return NextResponse.json(
        { ok: false, mode: "send_test", message: detail, latencyMs, probeOrigin },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Verify the probe row is readable through the dashboard pool, then remove it so analytics stay clean.
    const readPool = process.env.DATABASE_READONLY_URL ? getReadOnlyPool() : getWritePool();
    const readCheck = await readPool.query<{ id: string }>(
      "SELECT id FROM pageviews WHERE id = $1 AND site_id = $2",
      [probeId, siteId]
    );
    const storedAndReadable = readCheck.rows.length === 1;

    await getWritePool().query("DELETE FROM pageviews WHERE id = $1 AND site_id = $2", [
      probeId,
      siteId,
    ]);

    const liveStatus = await getSiteLiveStatus(siteId);
    return NextResponse.json(
      {
        ok: storedAndReadable,
        mode: "send_test",
        latencyMs,
        probeOrigin,
        message: storedAndReadable
          ? `Collector accepted origin ${probeOrigin}, wrote to PostgreSQL, verified read-only access, and cleaned up the probe in ${latencyMs} ms.`
          : "Collector returned 204, but the probe row could not be read back from PostgreSQL.",
        liveStatus,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed.";
    return NextResponse.json(
      { ok: false, mode, error: "verify_failed", message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
