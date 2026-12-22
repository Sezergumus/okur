// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { DEFAULT_RETENTION_DAYS, parseRetentionDays } from "@/db/prune";
import { generateShareToken } from "@/db/sites";

describe("retention pruning & public share token helpers", () => {
  it("clamps retention window days safely", () => {
    expect(parseRetentionDays(undefined)).toBe(DEFAULT_RETENTION_DAYS);
    expect(parseRetentionDays("180")).toBe(180);
    expect(parseRetentionDays(0)).toBe(1);
    expect(parseRetentionDays(-10)).toBe(1);
    expect(parseRetentionDays(99999)).toBe(3650);
    expect(parseRetentionDays("not-a-number")).toBe(DEFAULT_RETENTION_DAYS);
  });

  it("generates unique URL-safe public share tokens", () => {
    const t1 = generateShareToken();
    const t2 = generateShareToken();
    expect(t1).not.toBe(t2);
    expect(t1).toMatch(/^[A-Za-z0-9_-]{24,64}$/);
  });
});
