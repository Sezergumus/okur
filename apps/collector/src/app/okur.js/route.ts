// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { OKUR_TRACKER_ETAG, OKUR_TRACKER_SOURCE } from "@/generated/okur-bundle";

export const runtime = "nodejs";

export function GET(request: Request): NextResponse {
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch === OKUR_TRACKER_ETAG) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: OKUR_TRACKER_ETAG,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  return new NextResponse(OKUR_TRACKER_SOURCE, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      ETag: OKUR_TRACKER_ETAG,
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
