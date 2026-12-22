// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import {
  buildArticlePredicateSql,
  buildSectionFilterSql,
  clampReadingWpm,
  getArticlePrefixes,
  getSiteSectionOptions,
  isArticlePath,
  normalizeDomainEntry,
  normalizePathPrefix,
  normalizeSectionFilter,
  parseSiteConfig,
  validateSiteInput,
} from "@/lib/site-config";

describe("site-config parsing and normalization", () => {
  it("falls back cleanly to defaults for null, empty, or malformed configs", () => {
    expect(parseSiteConfig(null)).toEqual({
      readingWpm: 230,
      sections: [],
      articlePrefixes: [],
    });
    expect(parseSiteConfig("invalid")).toEqual({
      readingWpm: 230,
      sections: [],
      articlePrefixes: [],
    });
    expect(parseSiteConfig({ readingWpm: "not-a-number", sections: "nope" })).toEqual({
      readingWpm: 230,
      sections: [],
      articlePrefixes: [],
    });
  });

  it("clamps readingWpm within reasonable bounds", () => {
    expect(clampReadingWpm(220)).toBe(220);
    expect(clampReadingWpm("250")).toBe(250);
    expect(clampReadingWpm(10)).toBe(80);
    expect(clampReadingWpm(9999)).toBe(600);
    expect(clampReadingWpm(undefined)).toBe(230);
  });

  it("normalizes path prefixes and rejects invalid paths", () => {
    expect(normalizePathPrefix("/blog/")).toBe("/blog");
    expect(normalizePathPrefix("notes//deep/")).toBe("/notes/deep");
    expect(normalizePathPrefix("/")).toBe("/");
    expect(normalizePathPrefix("")).toBeNull();
    expect(normalizePathPrefix("/bad?query=1")).toBeNull();
    expect(normalizePathPrefix("/bad path")).toBeNull();
  });

  it("parses sections, deduplicates IDs, and skips reserved IDs", () => {
    const cfg = parseSiteConfig({
      readingWpm: 200,
      sections: [
        { id: "all", label: "Reserved", prefix: "/all" },
        { id: "other", label: "Reserved", prefix: "/other" },
        { id: "Blog", label: "Blog", prefix: "/blog/", isArticle: true },
        { id: "blog", label: "Duplicate", prefix: "/dup" },
        { id: "notes", label: "", prefix: "notes" },
      ],
      articlePrefixes: ["/essays/", "/essays", "invalid?x=1"],
    });

    expect(cfg).toEqual({
      readingWpm: 200,
      sections: [
        { id: "blog", label: "Blog", prefix: "/blog", isArticle: true },
        { id: "notes", label: "Notes", prefix: "/notes" },
      ],
      articlePrefixes: ["/essays"],
    });

    expect(getArticlePrefixes(cfg)).toEqual(["/essays", "/blog"]);
    expect(isArticlePath("/essays/one", cfg)).toBe(true);
    expect(isArticlePath("/blog/two", cfg)).toBe(true);
    expect(isArticlePath("/notes/three", cfg)).toBe(false);
  });

  it("builds section options and normalizes dynamic section filters", () => {
    expect(getSiteSectionOptions([])).toEqual([]);
    expect(normalizeSectionFilter("blog", [])).toBe("all");

    const sections = [
      { id: "blog", label: "Blog", prefix: "/blog" },
      { id: "docs", label: "Docs", prefix: "/docs" },
    ];
    expect(getSiteSectionOptions(sections)).toEqual([
      { value: "all", label: "All" },
      { value: "blog", label: "Blog" },
      { value: "docs", label: "Docs" },
      { value: "other", label: "Other" },
    ]);

    expect(normalizeSectionFilter("docs", sections)).toBe("docs");
    expect(normalizeSectionFilter("other", sections)).toBe("other");
    expect(normalizeSectionFilter("unknown", sections)).toBe("all");
  });

  it("builds parameterized SQL for section filters and escapes LIKE metacharacters", () => {
    const sections = [
      { id: "blog", label: "Blog", prefix: "/blog" },
      { id: "special", label: "Special", prefix: "/a_b%c" },
    ];

    const params1: unknown[] = ["site-1"];
    const clause1 = buildSectionFilterSql("special", sections, params1, "p.");
    expect(clause1).toBe("AND (p.path = $2 OR p.path LIKE $3 ESCAPE '\\')");
    expect(params1).toEqual(["site-1", "/a_b%c", "/a\\_b\\%c/%"]);

    const params2: unknown[] = ["site-1"];
    const clause2 = buildSectionFilterSql("other", sections, params2, "p.");
    expect(clause2).toBe(
      "AND NOT ((p.path = $2 OR p.path LIKE $3 ESCAPE '\\') OR (p.path = $4 OR p.path LIKE $5 ESCAPE '\\'))"
    );
    expect(params2).toEqual(["site-1", "/blog", "/blog/%", "/a_b%c", "/a\\_b\\%c/%"]);

    const params3: unknown[] = ["site-1"];
    expect(buildSectionFilterSql("all", sections, params3, "p.")).toBe("");
    expect(params3).toEqual(["site-1"]);
  });

  it("builds article predicates purely on words > 0 by default and appends configured prefixes", () => {
    const baseParams: unknown[] = ["site-1"];
    const defaultPred = buildArticlePredicateSql(parseSiteConfig({}), baseParams);
    expect(defaultPred).toBe("((words IS NOT NULL AND words > 0))");
    expect(baseParams).toEqual(["site-1"]);

    const customParams: unknown[] = ["site-1"];
    const customPred = buildArticlePredicateSql(
      parseSiteConfig({
        sections: [{ id: "writing", label: "Writing", prefix: "/writing", isArticle: true }],
      }),
      customParams
    );
    expect(customPred).toBe(
      "((words IS NOT NULL AND words > 0) OR (path = $2 OR path LIKE $3 ESCAPE '\\'))"
    );
    expect(customParams).toEqual(["site-1", "/writing", "/writing/%"]);
  });

  it("normalizes and validates domains including wildcards and localhost", () => {
    expect(normalizeDomainEntry("https://Example.COM/blog?x=1")).toBe("example.com");
    expect(normalizeDomainEntry("*.preview.example.com")).toBe("*.preview.example.com");
    expect(normalizeDomainEntry("localhost:3000")).toBe("localhost");
    expect(normalizeDomainEntry("127.0.0.1:8080")).toBe("127.0.0.1");
    expect(normalizeDomainEntry("*.com")).toBeNull();
    expect(normalizeDomainEntry("bad domain")).toBeNull();
    expect(normalizeDomainEntry("")).toBeNull();

    const valid = validateSiteInput({
      id: "My-Blog",
      name: "My Blog",
      domains: ["https://example.com", "EXAMPLE.com", "*.preview.example.com"],
      readingWpm: 210,
      sections: [{ id: "blog", label: "Blog", prefix: "/blog", isArticle: true }],
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.site.id).toBe("my-blog");
      expect(valid.site.domains).toEqual(["example.com", "*.preview.example.com"]);
      expect(valid.site.config.readingWpm).toBe(210);
      expect(valid.site.config.sections).toHaveLength(1);
    }

    expect(validateSiteInput({ id: "bad id!", name: "X", domains: ["example.com"] }).ok).toBe(false);
    expect(validateSiteInput({ id: "ok", name: "X", domains: [] }).ok).toBe(false);
    expect(validateSiteInput({ id: "ok", name: "X", domains: ["*.com"] }).ok).toBe(false);
  });
});
