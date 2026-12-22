// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

describe("isDashboardEnabled", () => {
  it("opens only when OKUR_DASHBOARD=1 and not in Vercel production", () => {
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "1" })).toBe(true);
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "1", VERCEL_ENV: "development" })).toBe(true);
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "1", VERCEL_ENV: "preview" })).toBe(true);
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "1", VERCEL_ENV: "production" })).toBe(false);
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "0" })).toBe(false);
    expect(isDashboardEnabled({})).toBe(false);
  });
});
