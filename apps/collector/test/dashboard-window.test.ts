// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { windowRange } from "@/db/dashboard";
import { formatChange, formatClock, formatWindow } from "@/lib/format";

const NOW = Date.UTC(2026, 11, 24, 6, 28, 30);

describe("windowRange", () => {
  it("covers whole UTC days and includes today", () => {
    const range = windowRange(30, NOW);
    expect(range.buckets).toHaveLength(30);
    expect(new Date(range.since).toISOString()).toBe("2026-11-25T00:00:00.000Z");
  });

  it("covers 24 whole hours for the shortest window", () => {
    const range = windowRange(1, NOW);
    expect(range.buckets).toHaveLength(24);
    expect(new Date(range.since).toISOString()).toBe("2026-12-23T07:00:00.000Z");
  });

  it("compares with an earlier window of exactly the same length", () => {
    for (const days of [1, 7, 30, 90] as const) {
      const { since, prevSince, prevUntil } = windowRange(days, NOW);
      const start = new Date(since).getTime();
      expect(new Date(prevUntil).getTime() - new Date(prevSince).getTime()).toBe(NOW - start);
      expect(new Date(prevUntil).getTime()).toBeLessThanOrEqual(start);
    }
  });
});

describe("dashboard wording", () => {
  it("describes changes without inventing one from nothing", () => {
    expect(formatChange(112, 100)).toBe("up 12%");
    expect(formatChange(96, 100)).toBe("down 4%");
    expect(formatChange(100, 100)).toBe("no change");
    expect(formatChange(5, 0)).toBe("");
  });

  it("writes every date in UTC", () => {
    expect(formatClock(NOW - 60_000, NOW)).toBe("06:27");
    expect(formatClock(NOW - 86_400_000, NOW)).toBe("Dec 23, 06:28");
    expect(formatWindow(7, NOW)).toBe("Dec 18 to Dec 24, UTC");
  });
});
