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
import { FailureLimiter, loginClientKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loginLimiter = new FailureLimiter();

export async function POST(request: Request): Promise<NextResponse> {
  if (getDashboardMode() !== "protected") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const client = loginClientKey(request.headers);
  const retryAfterSec = loginLimiter.retryAfterSec(client);
  if (retryAfterSec > 0) {
    return NextResponse.json(
      {
        error: "too_many_attempts",
        message: `Too many failed attempts. Try again in ${Math.ceil(retryAfterSec / 60)} min.`,
      },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfterSec) } }
    );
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
    loginLimiter.recordFailure(client);
    return NextResponse.json(
      { error: "invalid_password", message: "Incorrect dashboard password." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  loginLimiter.reset(client);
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
