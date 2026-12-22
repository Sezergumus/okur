// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { parseOkurYaml } from "@/lib/okur-yaml";

describe("parseOkurYaml", () => {
  it("parses standard block YAML with comments, wildcards, sections, and readingWpm", () => {
    const yaml = `
# Okur multi-site configuration
sites:
  - id: my-blog
    name: "My Technical Blog" # display name
    domains:
      - example.com
      - www.example.com
      - "*.preview.example.com"
    readingWpm: 220
    sections:
      - id: blog
        label: Blog
        prefix: /blog
        isArticle: true
      - id: notes
        label: Notes
        prefix: /notes

  - id: docs
    name: Product Docs
    domains: [docs.example.com, localhost]
    articlePrefixes: [/guides]
`;

    const res = parseOkurYaml(yaml);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.sites).toHaveLength(2);
    expect(res.sites[0]).toEqual({
      id: "my-blog",
      name: "My Technical Blog",
      domains: ["example.com", "www.example.com", "*.preview.example.com"],
      config: {
        readingWpm: 220,
        sections: [
          { id: "blog", label: "Blog", prefix: "/blog", isArticle: true },
          { id: "notes", label: "Notes", prefix: "/notes" },
        ],
        articlePrefixes: [],
      },
    });
    expect(res.sites[1]).toEqual({
      id: "docs",
      name: "Product Docs",
      domains: ["docs.example.com", "localhost"],
      config: {
        readingWpm: 230,
        sections: [],
        articlePrefixes: ["/guides"],
      },
    });
  });

  it("accepts JSON format as a fallback", () => {
    const json = JSON.stringify({
      sites: [
        {
          id: "json-site",
          name: "JSON Site",
          domains: ["json.example.com"],
          readingWpm: 250,
        },
      ],
    });
    const res = parseOkurYaml(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sites[0]?.id).toBe("json-site");
      expect(res.sites[0]?.config.readingWpm).toBe(250);
    }
  });

  it("reports duplicate site IDs, invalid domains, and tab indentation cleanly", () => {
    const dup = parseOkurYaml(`
sites:
  - id: blog
    name: First
    domains: [a.example.com]
  - id: blog
    name: Duplicate
    domains: [b.example.com]
`);
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.errors.some((e) => e.includes("duplicate site id"))).toBe(true);
    }

    const badDomain = parseOkurYaml(`
sites:
  - id: blog
    name: Bad
    domains: ["*.com"]
`);
    expect(badDomain.ok).toBe(false);

    const tabs = parseOkurYaml("sites:\n\t- id: blog\n");
    expect(tabs.ok).toBe(false);
  });
});
