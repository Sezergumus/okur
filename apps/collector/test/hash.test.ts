// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { computeVisitorHash, generateDailySalt, utcDayString } from "@/lib/hash";

describe("daily visitor hash", () => {
  it("produces deterministic hashes within the same day and site", () => {
    const salt = Buffer.from("0123456789abcdef0123456789abcdef", "utf8");
    const h1 = computeVisitorHash(salt, "example-blog", "203.0.113.5", "Mozilla/5.0");
    const h2 = computeVisitorHash(salt, "example-blog", "203.0.113.5", "Mozilla/5.0");
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("changes hash when daily salt or site rotates", () => {
    const day1Salt = generateDailySalt();
    const day2Salt = generateDailySalt();
    const h1 = computeVisitorHash(day1Salt, "example-blog", "203.0.113.5", "Mozilla/5.0");
    const h2 = computeVisitorHash(day2Salt, "example-blog", "203.0.113.5", "Mozilla/5.0");
    const hOtherSite = computeVisitorHash(day1Salt, "docs-site", "203.0.113.5", "Mozilla/5.0");
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(hOtherSite);
  });

  it("formats UTC calendar dates consistently", () => {
    expect(utcDayString(new Date("2026-11-27T23:59:59.000Z"))).toBe("2026-11-27");
  });
});
