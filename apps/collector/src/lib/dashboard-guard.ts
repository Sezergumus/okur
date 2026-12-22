// SPDX-License-Identifier: AGPL-3.0-only

export type DashboardMode = "disabled" | "local" | "protected";

export function getDashboardMode(
  env: Record<string, string | undefined> = process.env
): DashboardMode {
  if (env.OKUR_DASHBOARD_PASSWORD && env.OKUR_DASHBOARD_PASSWORD.trim().length > 0) {
    return "protected";
  }
  if (env.OKUR_DASHBOARD === "1" && env.VERCEL_ENV !== "production") {
    return "local";
  }
  return "disabled";
}

export function isDashboardEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getDashboardMode(env) !== "disabled";
}
