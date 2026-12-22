// SPDX-License-Identifier: AGPL-3.0-only
import { NextResponse } from "next/server";
import {
  createSessionToken,
  DASHBOARD_SESSION_COOKIE,
  isRequestHttps,
  SESSION_MAX_AGE_SEC,
  verifyDashboardPassword,
} from "@/lib/dashboard-auth";
import { getDashboardMode } from "@/lib/dashboard-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  if (getDashboardMode() !== "protected") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Invalid request body." },
      { status: 400 }
    );
  }

  const password =
    body && typeof body === "object" && !Array.isArray(body) && typeof (body as Record<string, unknown>).password === "string"
      ? ((body as Record<string, unknown>).password as string)
      : "";

  if (!verifyDashboardPassword(password)) {
    return NextResponse.json(
      { error: "invalid_password", message: "Incorrect dashboard password." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const token = createSessionToken();
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(DASHBOARD_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isRequestHttps(request),
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
  return res;
}

export async function DELETE(request: Request): Promise<NextResponse> {
  if (getDashboardMode() !== "protected") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(DASHBOARD_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isRequestHttps(request),
    path: "/",
    maxAge: 0,
  });
  return res;
}
