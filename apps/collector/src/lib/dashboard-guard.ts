// SPDX-License-Identifier: AGPL-3.0-only

export function isDashboardEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.OKUR_DASHBOARD === "1" && env.VERCEL_ENV !== "production";
}
