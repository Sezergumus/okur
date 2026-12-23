// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import {
  findSiteById,
  getOrCreateDailySalt,
  recordCustomEvent,
  recordEngagement,
  recordPageview,
} from "@/db/ingest";
import { isBotUserAgent } from "@/lib/bot";
import { computeVisitorHash } from "@/lib/hash";
import { parseUserAgent } from "@/lib/ua";
import {
  extractClientIp,
  isLocalhostOriginEnvEnabled,
  isOriginAllowed,
  MAX_PAYLOAD_BYTES,
  parseCollectorPayload,
  parseCountryHeader,
  parseOriginHost,
  readBodyLimited,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function canonicalOrigin(originHeader: string | null): string | null {
  if (!originHeader) return null;
  try {
    const url = new URL(originHeader);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function noContentResponse(allowedOrigin?: string | null): NextResponse {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Vary"] = "Origin";
  }
  return new NextResponse(null, { status: 204, headers });
}

function jsonError(
  error: string,
  status: number,
  allowedOrigin?: string | null
): NextResponse {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Vary"] = "Origin";
  }
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: Request): Promise<NextResponse> {
  const originHeader = request.headers.get("origin");
  const originHost = parseOriginHost(originHeader);
  const originValue = canonicalOrigin(originHeader);
  if (!originHost || !originValue) {
    return jsonError("missing_or_invalid_origin", 403);
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PAYLOAD_BYTES) {
      return jsonError("payload_too_large", 413);
    }
  }

  let rawBody: string | null;
  try {
    rawBody = await readBodyLimited(request, MAX_PAYLOAD_BYTES);
  } catch {
    return jsonError("unreadable_body", 400);
  }

  if (rawBody === null) {
    return jsonError("payload_too_large", 413);
  }

  const validated = parseCollectorPayload(rawBody, originHost);
  if (!validated.ok) {
    return jsonError(validated.error, validated.status);
  }

  const payload = validated.payload;
  let verifiedOrigin: string | null = null;

  try {
    const site = await findSiteById(payload.siteId);
    const allowLocalhost = isLocalhostOriginEnvEnabled();
    if (!site || !isOriginAllowed(originHost, site.domains, { allowLocalhost })) {
      return jsonError("origin_not_allowed", 403);
    }
    verifiedOrigin = originValue;

    const userAgent = request.headers.get("user-agent") ?? "";
    if (isBotUserAgent(userAgent)) {
      return noContentResponse(verifiedOrigin);
    }

    if (payload.type === "pv") {
      const salt = await getOrCreateDailySalt();
      const clientIp = extractClientIp(request.headers);
      const visitorHash = computeVisitorHash(salt, payload.siteId, clientIp, userAgent);
      const ua = parseUserAgent(userAgent);
      const country = parseCountryHeader(
        request.headers.get("x-vercel-ip-country") ?? request.headers.get("cf-ipcountry")
      );

      await recordPageview({
        payload,
        host: originHost,
        country,
        device: ua.device,
        browser: ua.browser,
        os: ua.os,
        visitorHash,
      });
      return noContentResponse(verifiedOrigin);
    }

    if (payload.type === "eng") {
      const result = await recordEngagement(payload);
      if (result.status === "rejected") {
        return jsonError(result.reason, 400, verifiedOrigin);
      }
      return noContentResponse(verifiedOrigin);
    }

    await recordCustomEvent(payload);
    return noContentResponse(verifiedOrigin);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown_error";
    console.error("[okur/ingest] database error:", msg);
    return jsonError("ingest_unavailable", 503, verifiedOrigin);
  }
}
