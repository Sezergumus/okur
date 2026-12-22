// SPDX-License-Identifier: AGPL-3.0-only
import crypto from "node:crypto";

export function utcDayString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function generateDailySalt(): Buffer {
  return crypto.randomBytes(32);
}

export function computeVisitorHash(
  salt: Buffer,
  siteId: string,
  ip: string,
  userAgent: string
): string {
  return crypto
    .createHash("sha256")
    .update(salt)
    .update("|")
    .update(siteId)
    .update("|")
    .update(ip)
    .update("|")
    .update(userAgent)
    .digest("hex");
}
