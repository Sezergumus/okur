// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { canonicalSource, DIRECT_SOURCE } from "@/lib/sources";
import { isVisitorHash, visitorAvatarSvg, visitorCode, visitorName } from "@/lib/visitor";

describe("canonicalSource", () => {
  it("merges referrer hosts and utm_source spellings into one source", () => {
    expect(canonicalSource("linkedin.com", "linkedin")).toBe("LinkedIn");
    expect(canonicalSource("www.linkedin.com", null)).toBe("LinkedIn");
    expect(canonicalSource(null, "linkedin")).toBe("LinkedIn");
    expect(canonicalSource("lnkd.in", null)).toBe("LinkedIn");
    expect(canonicalSource("t.co", null)).toBe("X");
    expect(canonicalSource("news.ycombinator.com", null)).toBe("Hacker News");
  });

  it("maps every Google country domain to Google", () => {
    expect(canonicalSource("www.google.com", null)).toBe("Google");
    expect(canonicalSource("google.com.tr", null)).toBe("Google");
    expect(canonicalSource("google.de", null)).toBe("Google");
    expect(canonicalSource("googleblog.com", null)).toBe("googleblog.com");
  });

  it("keeps unknown hosts and labels missing ones as direct", () => {
    expect(canonicalSource("example.org", null)).toBe("example.org");
    expect(canonicalSource(null, null)).toBe(DIRECT_SOURCE);
    expect(canonicalSource("", "")).toBe(DIRECT_SOURCE);
  });
});

describe("visitor display helpers", () => {
  const hash = "262199b682ad731db2a30fcd0ff734b71493039e25395de8d10124d3159443ff";
  const otherHash = "040b7c29d1a8f0521948bcde040b7c29d1a8f0521948bcde040b7c29d1a8f052";

  it("is deterministic per hash", () => {
    expect(visitorName(hash)).toBe(visitorName(hash));
    expect(visitorCode(hash)).toBe(hash.slice(0, 6));
    expect(visitorAvatarSvg(hash)).toBe(visitorAvatarSvg(hash));
    expect(visitorAvatarSvg(hash)).not.toBe(visitorAvatarSvg(otherHash));
  });

  it("renders a themed Notionists SVG without metadata", () => {
    const svg = visitorAvatarSvg(hash);
    expect(svg).toContain("<svg");
    expect(svg).not.toContain("<metadata");
    expect(svg).toContain("#191714");
    expect(svg).toContain("#faf7f0");
  });

  it("accepts only hex hashes in URLs", () => {
    expect(isVisitorHash(hash)).toBe(true);
    expect(isVisitorHash("../etc")).toBe(false);
    expect(isVisitorHash(undefined)).toBe(false);
  });
});
