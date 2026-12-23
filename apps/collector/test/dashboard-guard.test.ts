// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  verifyDashboardPassword,
  verifySessionToken,
} from "@/lib/dashboard-auth";
import { getDashboardMode, isDashboardEnabled } from "@/lib/dashboard-guard";

describe("dashboard mode & protected session auth", () => {
  it("resolves disabled, local, and protected modes accurately", () => {
    expect(getDashboardMode({ OKUR_DASHBOARD: "1" })).toBe("local");
    expect(getDashboardMode({ OKUR_DASHBOARD: "1", VERCEL_ENV: "development" })).toBe("local");
    expect(getDashboardMode({ OKUR_DASHBOARD: "1", VERCEL_ENV: "preview" })).toBe("local");
    expect(getDashboardMode({ OKUR_DASHBOARD: "1", VERCEL_ENV: "production" })).toBe("disabled");
    expect(getDashboardMode({ OKUR_DASHBOARD: "0" })).toBe("disabled");
    expect(getDashboardMode({})).toBe("disabled");

    // Protected mode works on Docker, VPS, and production when password is set.
    expect(
      getDashboardMode({ OKUR_DASHBOARD_PASSWORD: "super-secret-password", VERCEL_ENV: "production" })
    ).toBe("protected");
    expect(isDashboardEnabled({ OKUR_DASHBOARD_PASSWORD: "super-secret-password" })).toBe(true);
    expect(isDashboardEnabled({ OKUR_DASHBOARD: "1", VERCEL_ENV: "production" })).toBe(false);
  });

  it("verifies passwords and signs/validates expiring HMAC session cookies", () => {
    const env = { OKUR_DASHBOARD_PASSWORD: "correct-horse-battery-staple" };
    expect(verifyDashboardPassword("correct-horse-battery-staple", env)).toBe(true);
    expect(verifyDashboardPassword("wrong-password", env)).toBe(false);
    expect(verifyDashboardPassword("", env)).toBe(false);

    const now = 1_700_000_000_000;
    const token = createSessionToken(now, env);
    expect(verifySessionToken(token, now + 60_000, env)).toBe(true);

    // Expired token is rejected.
    expect(verifySessionToken(token, now + 15 * 86_400_000, env)).toBe(false);

    // Tampered token or changed password is rejected.
    const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    expect(verifySessionToken(tampered, now + 60_000, env)).toBe(false);
    expect(
      verifySessionToken(token, now + 60_000, { OKUR_DASHBOARD_PASSWORD: "rotated-password" })
    ).toBe(false);

    // Rotating the password signs everyone out even with a separate session secret.
    const withSecret = { ...env, OKUR_SESSION_SECRET: "signing-secret" };
    const secretToken = createSessionToken(now, withSecret);
    expect(verifySessionToken(secretToken, now, withSecret)).toBe(true);
    expect(
      verifySessionToken(secretToken, now, { ...withSecret, OKUR_DASHBOARD_PASSWORD: "rotated" })
    ).toBe(false);
  });
});
