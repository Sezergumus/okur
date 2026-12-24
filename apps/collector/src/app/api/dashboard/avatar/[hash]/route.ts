// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import { enforceDashboardApiAccess } from "@/lib/dashboard-session";
import { isVisitorHash, visitorAvatarSvg } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The portrait depends on nothing but the hash, so the browser may keep it for good. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ hash: string }> }
): Promise<NextResponse> {
  const denied = await enforceDashboardApiAccess();
  if (denied) return denied;

  const { hash } = await params;
  if (!isVisitorHash(hash)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return new NextResponse(visitorAvatarSvg(hash), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
