// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): NextResponse {
  return NextResponse.json(
    {
      service: "okur-analytics",
      status: "ok",
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
