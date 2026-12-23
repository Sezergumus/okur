// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { classifyReading, mergeEngagement, minReadMsForWords } from "@/lib/reading";

describe("classifyReading", () => {
  it("computes the 40% of 230 wpm threshold accurately", () => {
    // 1150 words / 230 wpm = 5 minutes = 300,000 ms; 40% = 120,000 ms.
    expect(minReadMsForWords(1150)).toBeCloseTo(120_000, 3);
  });

  it("classifies read, skim, and left_early from raw fields", () => {
    expect(classifyReading({ words: 1150, engagedMs: 120_000, reachedEnd: true })).toBe("read");
    expect(classifyReading({ words: 1150, engagedMs: 119_999, reachedEnd: true })).toBe("skim");
    expect(classifyReading({ words: 1150, engagedMs: 250_000, reachedEnd: false })).toBe("left_early");
    expect(classifyReading({ words: null, engagedMs: 50_000, reachedEnd: true })).toBe("skim");
  });

  it("respects custom per-site readingWpm thresholds", () => {
    // 1000 words at 200 wpm = 5 min = 300,000 ms; 40% = 120,000 ms.
    expect(minReadMsForWords(1000, 200)).toBeCloseTo(120_000, 3);
    expect(
      classifyReading({ words: 1000, engagedMs: 120_000, reachedEnd: true, readingWpm: 200 })
    ).toBe("read");
    expect(
      classifyReading({ words: 1000, engagedMs: 110_000, reachedEnd: true, readingWpm: 200 })
    ).toBe("skim");
  });
});

describe("mergeEngagement", () => {
  const baseTs = 1_700_000_000_000;

  it("keeps monotonic maximums and caps values within elapsed time", () => {
    const first = mergeEngagement(
      {
        tsMs: baseTs,
        engagedMs: 0,
        maxScroll: 0,
        reachedEnd: false,
        words: 1000,
        sections: null,
      },
      {
        engagedMs: 15_000,
        maxScroll: 65,
        reachedEnd: false,
        sections: [
          { id: "intro", ms: 6_000, title: "Intro", order: 0 },
          { id: "body", ms: 9_000, title: "Body", order: 1 },
        ],
      },
      baseTs + 20_000
    );

    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.engagedMs).toBe(15_000);
    expect(first.maxScroll).toBe(65);
    expect(first.reachedEnd).toBe(false);

    // Out-of-order lower beacon must never decrease stored metrics.
    const outOfOrder = mergeEngagement(
      {
        tsMs: baseTs,
        engagedMs: first.engagedMs,
        maxScroll: first.maxScroll,
        reachedEnd: first.reachedEnd,
        words: first.words,
        sections: first.sections,
      },
      {
        engagedMs: 10_000,
        maxScroll: 40,
        reachedEnd: true,
        sections: [{ id: "intro", ms: 2_000, order: 0 }],
      },
      baseTs + 25_000
    );

    expect(outOfOrder.ok).toBe(true);
    if (!outOfOrder.ok) return;
    expect(outOfOrder.engagedMs).toBe(15_000);
    expect(outOfOrder.maxScroll).toBe(65);
    expect(outOfOrder.reachedEnd).toBe(true);
    expect(outOfOrder.sections?.intro?.ms).toBe(6_000);
    expect(outOfOrder.sections?.body?.ms).toBe(9_000);
  });

  it("caps slight network-flight drift within grace window to elapsed time", () => {
    const res = mergeEngagement(
      {
        tsMs: baseTs,
        engagedMs: 0,
        maxScroll: 0,
        reachedEnd: false,
        words: 500,
        sections: null,
      },
      {
        engagedMs: 10_800,
        maxScroll: 100,
        reachedEnd: true,
      },
      baseTs + 10_000
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.engagedMs).toBe(10_000);
    }
  });

  it("rejects engagement larger than elapsed time beyond grace tolerance", () => {
    const res = mergeEngagement(
      {
        tsMs: baseTs,
        engagedMs: 0,
        maxScroll: 0,
        reachedEnd: false,
        words: 1000,
        sections: null,
      },
      {
        engagedMs: 60_000,
        maxScroll: 100,
        reachedEnd: true,
      },
      baseTs + 5_000
    );

    expect(res).toEqual({
      ok: false,
      reason: "engagement_exceeds_elapsed",
    });
  });

  it("rejects forged section dwell larger than elapsed time", () => {
    const res = mergeEngagement(
      {
        tsMs: baseTs,
        engagedMs: 0,
        maxScroll: 0,
        reachedEnd: false,
        words: 1000,
        sections: null,
      },
      {
        engagedMs: 4_000,
        maxScroll: 50,
        reachedEnd: false,
        sections: [{ id: "intro", ms: 40_000, order: 0 }],
      },
      baseTs + 5_000
    );

    expect(res).toEqual({
      ok: false,
      reason: "section_exceeds_elapsed",
    });
  });

  it("stores sections whose heading ID matches an Object.prototype member", () => {
    const merged = mergeEngagement(
      { tsMs: 0, engagedMs: 0, maxScroll: 0, reachedEnd: false, words: null, sections: null },
      {
        engagedMs: 500,
        maxScroll: 10,
        reachedEnd: false,
        sections: [{ id: "constructor", ms: 400, title: "Constructor", order: 3 }],
      },
      1_000
    );
    expect(merged.ok && merged.sections).toEqual({
      constructor: { ms: 400, title: "Constructor", order: 3 },
    });
  });
});
