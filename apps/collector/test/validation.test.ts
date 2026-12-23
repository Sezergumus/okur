// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import {
  isOriginAllowed,
  MAX_PAYLOAD_BYTES,
  parseCollectorPayload,
  parseCountryHeader,
  parseOriginHost,
  readBodyLimited,
} from "@/lib/validation";

const SAMPLE_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("origin validation", () => {
  it("accepts configured site domains and rejects localhost, previews, and forged origins", () => {
    const domains = ["example.com"];
    expect(isOriginAllowed(parseOriginHost("https://example.com"), domains)).toBe(true);
    expect(isOriginAllowed(parseOriginHost("http://localhost:3000"), domains)).toBe(false);
    expect(isOriginAllowed(parseOriginHost("https://blog-git-main.vercel.app"), domains)).toBe(
      false
    );
    expect(isOriginAllowed(parseOriginHost("https://evil-example.com"), domains)).toBe(false);
    expect(isOriginAllowed(parseOriginHost("https://example.com.attacker.test"), domains)).toBe(
      false
    );
    expect(isOriginAllowed(parseOriginHost(null), domains)).toBe(false);
  });

  it("supports wildcard subdomains and opt-in localhost dev origins", () => {
    const domains = ["example.com", "*.preview.example.com"];
    expect(isOriginAllowed(parseOriginHost("https://pr-42.preview.example.com"), domains)).toBe(true);
    expect(isOriginAllowed(parseOriginHost("https://a.b.preview.example.com"), domains)).toBe(true);
    expect(isOriginAllowed(parseOriginHost("https://preview.example.com"), domains)).toBe(false);
    expect(isOriginAllowed(parseOriginHost("https://evilpreview.example.com"), domains)).toBe(false);
    // Reject overly broad top-level wildcards
    expect(isOriginAllowed(parseOriginHost("https://example.com"), ["*.com"])).toBe(false);

    // Localhost requires either explicit allowLocalhost option or explicit domain entry
    expect(isOriginAllowed(parseOriginHost("http://localhost:3000"), domains)).toBe(false);
    expect(
      isOriginAllowed(parseOriginHost("http://localhost:3000"), domains, { allowLocalhost: true })
    ).toBe(true);
    expect(
      isOriginAllowed(parseOriginHost("http://127.0.0.1:4321"), domains, { allowLocalhost: true })
    ).toBe(true);
    expect(isOriginAllowed(parseOriginHost("http://localhost:3000"), ["localhost"])).toBe(true);
  });
});

describe("parseCollectorPayload", () => {
  it("validates a pageview payload and strips same-origin referrers", () => {
    const raw = JSON.stringify({
      t: "pv",
      s: "example-blog",
      id: SAMPLE_UUID,
      p: "/blog/my-post/?ignored=1",
      ti: "Measuring Real Reading",
      r: "https://www.linkedin.com/feed/",
      us: "linkedin",
      um: "social",
      w: 1450,
    });
    const result = parseCollectorPayload(raw, "example.com");
    expect(result).toEqual({
      ok: true,
      payload: {
        type: "pv",
        siteId: "example-blog",
        id: SAMPLE_UUID,
        path: "/blog/my-post",
        title: "Measuring Real Reading",
        referrerHost: "linkedin.com",
        utmSource: "linkedin",
        utmMedium: "social",
        utmCampaign: null,
        words: 1450,
      },
    });

    const sameHostRaw = JSON.stringify({
      t: "pv",
      s: "example-blog",
      id: SAMPLE_UUID,
      p: "/guides",
      r: "https://example.com/",
    });
    const sameHost = parseCollectorPayload(sameHostRaw, "example.com");
    expect(sameHost.ok).toBe(true);
    if (sameHost.ok && sameHost.payload.type === "pv") {
      expect(sameHost.payload.referrerHost).toBeNull();
    }
  });

  it("rejects oversized payloads with 413", () => {
    const huge = JSON.stringify({
      t: "ev",
      s: "example-blog",
      n: "big_event",
      pr: { pad: "x".repeat(MAX_PAYLOAD_BYTES + 200) },
    });
    const result = parseCollectorPayload(huge, "example.com");
    expect(result).toEqual({
      ok: false,
      status: 413,
      error: "payload_too_large",
    });
  });

  it("validates engagement payloads with ordered section tuples", () => {
    const raw = JSON.stringify({
      t: "eng",
      s: "example-blog",
      id: SAMPLE_UUID,
      em: 45_000,
      ms: 92,
      re: true,
      w: 1200,
      sec: [
        ["intro", 12_000, "Introduction", 180],
        ["deep-dive", 33_000, "Deep dive"],
      ],
    });
    const result = parseCollectorPayload(raw, "example.com");
    expect(result.ok).toBe(true);
    if (result.ok && result.payload.type === "eng") {
      expect(result.payload.sections).toEqual([
        { id: "intro", ms: 12_000, title: "Introduction", words: 180, order: 0 },
        { id: "deep-dive", ms: 33_000, title: "Deep dive", order: 1 },
      ]);
    }
  });

  it("skips unusable sections instead of losing the whole engagement update", () => {
    const sec: unknown[] = Array.from({ length: 90 }, (_, i) => [`s${i}`, 10]);
    sec[1] = ["has space", 10];
    sec[2] = ["__proto__", 10];
    const result = parseCollectorPayload(
      JSON.stringify({ t: "eng", s: "example-blog", id: SAMPLE_UUID, em: 10, ms: 5, re: false, sec }),
      "example.com"
    );
    expect(result.ok).toBe(true);
    if (result.ok && result.payload.type === "eng") {
      expect(result.payload.sections).toHaveLength(78);
    }
  });

  it("removes characters PostgreSQL cannot store", () => {
    const pv = parseCollectorPayload(
      JSON.stringify({
        t: "pv",
        s: "example-blog",
        id: SAMPLE_UUID,
        p: "/a\u0000b",
        ti: `${"x".repeat(159)}\u{1F600}`,
      }),
      "example.com"
    );
    expect(pv).toMatchObject({ ok: true, payload: { path: "/a b", title: "x".repeat(159) } });

    const ev = parseCollectorPayload(
      JSON.stringify({ t: "ev", s: "example-blog", n: "e", pr: { k: "a\u0000b\ud800" } }),
      "example.com"
    );
    expect(ev).toMatchObject({ ok: true, payload: { props: { k: "a b" } } });
  });

  it("stops reading a body once it exceeds the limit", async () => {
    const make = (body: string) => new Request("http://localhost/", { method: "POST", body });
    expect(await readBodyLimited(make("héllo"), 6)).toBe("héllo");
    expect(await readBodyLimited(make("héllo!"), 6)).toBeNull();
  });

  it("rejects invalid UUID, out-of-range scroll, and malformed custom event names", () => {
    expect(
      parseCollectorPayload(
        JSON.stringify({ t: "pv", s: "example-blog", id: "not-a-uuid", p: "/" }),
        "example.com"
      )
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      parseCollectorPayload(
        JSON.stringify({ t: "eng", s: "example-blog", id: SAMPLE_UUID, em: 1000, ms: 120, re: false }),
        "example.com"
      )
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      parseCollectorPayload(
        JSON.stringify({ t: "ev", s: "example-blog", n: "bad event name!" }),
        "example.com"
      )
    ).toMatchObject({ ok: false, status: 400 });
  });

  it("validates two-letter country header codes", () => {
    expect(parseCountryHeader("tr")).toBe("TR");
    expect(parseCountryHeader("US")).toBe("US");
    expect(parseCountryHeader("Turkey")).toBeNull();
    expect(parseCountryHeader("XX")).toBeNull();
    expect(parseCountryHeader(null)).toBeNull();
  });
});
