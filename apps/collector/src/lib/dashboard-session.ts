// SPDX-License-Identifier: AGPL-3.0-only
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { DASHBOARD_SESSION_COOKIE, verifySessionToken } from "./dashboard-auth";
import { getDashboardMode, type DashboardMode } from "./dashboard-guard";

export async function isDashboardSessionAuthenticated(): Promise<boolean> {
  const mode = getDashboardMode();
  if (mode === "local") return true;
  if (mode === "disabled") return false;

  const store = await cookies();
  const token = store.get(DASHBOARD_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

/**
 * Enforces dashboard access inside Server Components (layout & pages).
 * - disabled  -> 404
 * - protected -> redirects to /login when unauthenticated
 * - local     -> allowed
 */
export async function requireDashboardPageAccess(): Promise<DashboardMode> {
  const mode = getDashboardMode();
  if (mode === "disabled") {
    notFound();
  }
  if (mode === "protected") {
    const authed = await isDashboardSessionAuthenticated();
    if (!authed) {
      redirect("/login");
    }
  }
  return mode;
}

/**
 * Enforces dashboard access inside /api/dashboard/* route handlers.
 * Returns a NextResponse error if blocked, or null if authorized.
 */
export async function enforceDashboardApiAccess(): Promise<NextResponse | null> {
  const mode = getDashboardMode();
  if (mode === "disabled") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  // Local mode has no session cookie, so other websites open in the same browser
  // must not be able to reach these endpoints.
  const fetchSite = (await headers()).get("sec-fetch-site");
  if (fetchSite === "cross-site" || fetchSite === "same-site") {
    return NextResponse.json({ error: "cross_origin_request" }, { status: 403 });
  }
  if (mode === "protected") {
    const authed = await isDashboardSessionAuthenticated();
    if (!authed) {
      return NextResponse.json(
        { error: "unauthorized", message: "Dashboard authentication required." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
  }
  return null;
}
