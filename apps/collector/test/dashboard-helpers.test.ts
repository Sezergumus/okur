// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import {
  clampDays,
  hasActiveOverviewFilters,
  normalizeOverviewFilters,
  normalizeSectionFilter,
} from "@/db/dashboard";
import { visitorName } from "@/lib/visitor";

describe("dashboard helpers & brand copy rules", () => {
  it("supports 24h (1), 7d, 30d, and 90d windows", () => {
    expect(clampDays("24h")).toBe(1);
    expect(clampDays("1")).toBe(1);
    expect(clampDays(1)).toBe(1);
    expect(clampDays(7)).toBe(7);
    expect(clampDays("90")).toBe(90);
    expect(clampDays("invalid")).toBe(30);
    expect(clampDays(undefined)).toBe(30);
  });

  it("normalizes section and overview cross-filters cleanly", () => {
    const sections = [
      { id: "blog", label: "Blog", prefix: "/blog" },
      { id: "guides", label: "Guides", prefix: "/guides" },
    ];
    expect(normalizeSectionFilter("guides", sections)).toBe("guides");
    expect(normalizeSectionFilter("other", sections)).toBe("other");
    expect(normalizeSectionFilter("unknown", sections)).toBe("all");
    expect(normalizeSectionFilter("guides", [])).toBe("all");

    const empty = normalizeOverviewFilters({ source: "   " });
    expect(hasActiveOverviewFilters(empty)).toBe(false);

    const active = normalizeOverviewFilters({
      source: " LinkedIn ",
      country: "TR",
      event: "download_dataset",
    });
    expect(hasActiveOverviewFilters(active)).toBe(true);
    expect(active).toEqual({
      source: "LinkedIn",
      country: "TR",
      event: "download_dataset",
    });
  });

  it("never uses 'Mole' in generated visitor pseudonyms", () => {
    for (let i = 0; i < 32; i += 1) {
      const hexByte = i.toString(16).padStart(2, "0");
      const name = visitorName(`${hexByte}${hexByte}deadbeef00112233`);
      expect(name.toLowerCase()).not.toContain("mole");
    }
    expect(visitorName("0000deadbeef00112233")).toBe("Amber Miner");
  });
});
