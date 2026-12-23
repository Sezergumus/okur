// SPDX-License-Identifier: AGPL-3.0-only
import crypto from "node:crypto";

export const DASHBOARD_SESSION_COOKIE = "okur_session";
export const SESSION_MAX_AGE_SEC = 14 * 24 * 60 * 60; // 14 days

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

function deriveSigningKey(env: Record<string, string | undefined> = process.env): Buffer | null {
  const password = env.OKUR_DASHBOARD_PASSWORD?.trim();
  if (!password) return null;
  // The password is always part of the key, so changing it signs every session out.
  const secret = env.OKUR_SESSION_SECRET?.trim() ?? "";
  return crypto
    .createHmac("sha256", `okur-session:${secret}`)
    .update(password, "utf8")
    .digest();
}

export function verifyDashboardPassword(
  candidate: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const expected = env.OKUR_DASHBOARD_PASSWORD?.trim();
  if (!expected || !candidate) return false;
  return timingSafeStringEqual(candidate, expected);
}

export function createSessionToken(
  nowMs: number = Date.now(),
  env: Record<string, string | undefined> = process.env
): string {
  const key = deriveSigningKey(env);
  if (!key) {
    throw new Error("OKUR_DASHBOARD_PASSWORD is not configured.");
  }
  const expiresAtSec = Math.floor(nowMs / 1000) + SESSION_MAX_AGE_SEC;
  const payload = String(expiresAtSec);
  const sig = crypto.createHmac("sha256", key).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  nowMs: number = Date.now(),
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!token) return false;
  const key = deriveSigningKey(env);
  if (!key) return false;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;
  const expStr = token.slice(0, dotIdx);
  const sigHex = token.slice(dotIdx + 1);
  if (!/^\d{1,16}$/.test(expStr) || !/^[0-9a-f]{64}$/.test(sigHex)) {
    return false;
  }

  const expiresAtSec = Number.parseInt(expStr, 10);
  if (!Number.isFinite(expiresAtSec) || expiresAtSec <= Math.floor(nowMs / 1000)) {
    return false;
  }

  const expectedHex = crypto.createHmac("sha256", key).update(expStr).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sigHex, "hex"), Buffer.from(expectedHex, "hex"));
}

export function isRequestHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "https") return true;
  if (forwarded === "http") return false;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}
