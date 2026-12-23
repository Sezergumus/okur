// SPDX-License-Identifier: AGPL-3.0-only
// End-to-end integration test against a live PostgreSQL instance (Docker or Neon dev branch).
// Run via: pnpm test:e2e
import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as ingestPost } from "@/app/api/e/route";
import { closePools, getReadOnlyPool, getWritePool, loadLocalEnvFiles } from "@/db/client";
import { getArticleDetail, getArticlesList, getOverviewData } from "@/db/dashboard";
import { runMigrations } from "@/db/migrate";
import { MAX_PAYLOAD_BYTES } from "@/lib/validation";

loadLocalEnvFiles();
// Origin checks below must not depend on a developer's local override.
process.env.ALLOW_LOCALHOST_ORIGIN = "0";
const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("collector end-to-end with Postgres", () => {
  const testSiteId = "e2e-test-site";
  const testDomain = "e2e.example.com";
  const browserUa =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  async function ensureTestSite(): Promise<void> {
    await getWritePool().query(
      `INSERT INTO sites (id, name, domains, config)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name,
             domains = EXCLUDED.domains,
             config = EXCLUDED.config`,
      [
        testSiteId,
        "E2E Test Blog",
        [testDomain],
        JSON.stringify({
          readingWpm: 230,
          sections: [
            { id: "blog", label: "Blog", prefix: "/blog", isArticle: true },
            { id: "guides", label: "Guides", prefix: "/guides" },
          ],
        }),
      ]
    );
  }

  async function removeTestSite(): Promise<void> {
    await getWritePool().query("DELETE FROM sites WHERE id = $1", [testSiteId]);
  }

  beforeAll(async () => {
    await runMigrations();
    await removeTestSite();
    await ensureTestSite();
  });

  afterAll(async () => {
    try {
      await removeTestSite();
    } finally {
      await closePools();
    }
  });

  function buildRequest(body: string, overrides: Record<string, string> = {}): Request {
    return new Request("http://localhost:3000/api/e", {
      method: "POST",
      headers: {
        "content-type": "text/plain",
        origin: `https://${testDomain}`,
        "user-agent": browserUa,
        "x-forwarded-for": "198.51.100.42",
        "x-vercel-ip-country": "US",
        ...overrides,
      },
      body,
    });
  }

  it("rejects forged origins, localhost, and preview origins", async () => {
    const pv = JSON.stringify({
      t: "pv",
      s: testSiteId,
      id: crypto.randomUUID(),
      p: "/blog/test-forged",
    });

    const forgedRes = await ingestPost(buildRequest(pv, { origin: "https://attacker.example" }));
    expect(forgedRes.status).toBe(403);
    expect(forgedRes.headers.get("access-control-allow-origin")).toBeNull();

    const localRes = await ingestPost(buildRequest(pv, { origin: "http://localhost:3000" }));
    expect(localRes.status).toBe(403);

    const previewRes = await ingestPost(
      buildRequest(pv, { origin: "https://example-preview.vercel.app" })
    );
    expect(previewRes.status).toBe(403);
  });

  it("rejects oversized payloads with 413", async () => {
    const huge = JSON.stringify({
      t: "ev",
      s: testSiteId,
      n: "oversized",
      pr: { blob: "a".repeat(MAX_PAYLOAD_BYTES + 100) },
    });
    const res = await ingestPost(buildRequest(huge));
    expect(res.status).toBe(413);
  });

  it("stores titles, sections, and props containing characters PostgreSQL rejects", async () => {
    const id = crypto.randomUUID();
    const send = (payload: object) =>
      ingestPost(buildRequest(JSON.stringify({ s: testSiteId, id, ...payload })));
    const odd = "a\u0000b\ud800";
    expect((await send({ t: "pv", p: "/blog/odd", ti: odd })).status).toBe(204);
    expect(
      (await send({ t: "eng", em: 100, ms: 10, re: false, sec: [["constructor", 100, odd]] })).status
    ).toBe(204);
    expect((await send({ t: "ev", n: "odd", pr: { k: odd } })).status).toBe(204);
  });

  it("silently drops bot user agents with 204 and writes no row", async () => {
    const id = crypto.randomUUID();
    const res = await ingestPost(
      buildRequest(
        JSON.stringify({ t: "pv", s: testSiteId, id, p: "/blog/bot-should-not-store" }),
        { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }
      )
    );
    expect(res.status).toBe(204);

    const check = await getWritePool().query("SELECT id FROM pageviews WHERE id = $1", [id]);
    expect(check.rows).toHaveLength(0);
  });

  it("ingests a pageview, rejects forged engagement, accepts valid engagement, and reads via read-only role", async () => {
    const id = crypto.randomUUID();
    const testPath = `/blog/e2e-${id.slice(0, 8)}`;

    const pvRes = await ingestPost(
      buildRequest(
        JSON.stringify({
          t: "pv",
          s: testSiteId,
          id,
          p: testPath,
          ti: "E2E Reading Depth Test",
          r: "https://www.linkedin.com/posts/demo",
          us: "linkedin",
          w: 460,
        })
      )
    );
    expect(pvRes.status).toBe(204);
    expect(pvRes.headers.get("access-control-allow-origin")).toBe(`https://${testDomain}`);
    expect(pvRes.headers.get("vary")).toBe("Origin");

    // Engagement massively exceeding elapsed time must be rejected with 400.
    const forgedEngRes = await ingestPost(
      buildRequest(
        JSON.stringify({
          t: "eng",
          s: testSiteId,
          id,
          em: 300_000,
          ms: 100,
          re: true,
        })
      )
    );
    expect(forgedEngRes.status).toBe(400);

    // Backdate the pageview by 90s in DB so we can send realistic engaged time.
    await getWritePool().query(
      "UPDATE pageviews SET ts = now() - interval '90 seconds' WHERE id = $1",
      [id]
    );

    const validEngRes = await ingestPost(
      buildRequest(
        JSON.stringify({
          t: "eng",
          s: testSiteId,
          id,
          em: 65_000,
          ms: 100,
          re: true,
          sec: [
            ["intro", 20_000, "Intro", 180],
            ["details", 45_000, "Details", 280],
          ],
        })
      )
    );
    expect(validEngRes.status).toBe(204);

    // Custom event linked to the pageview.
    const evRes = await ingestPost(
      buildRequest(
        JSON.stringify({
          t: "ev",
          s: testSiteId,
          id,
          n: "download_dataset",
          pr: { format: "csv" },
        })
      )
    );
    expect(evRes.status).toBe(204);

    if (process.env.DATABASE_READONLY_URL) {
      // Verify read-only role cannot write or read salts.
      await expect(
        getReadOnlyPool().query("DELETE FROM pageviews WHERE id = $1", [id])
      ).rejects.toThrow();
      await expect(getReadOnlyPool().query("SELECT * FROM salts")).rejects.toThrow();

      // Verify dashboard queries classify the article as "read" (460 words -> threshold 48,000 ms, engaged 65,000 ms).
      const overview = await getOverviewData(testSiteId, 1, "blog", { source: "LinkedIn" });
      expect(overview?.totals.views).toBeGreaterThanOrEqual(1);
      expect(overview?.daily).toHaveLength(24);
      const dlEvent = overview?.events.find((e) => e.name === "download_dataset");
      expect(dlEvent?.propBreakdowns.some((g) => g.key === "format")).toBe(true);

      const articles = await getArticlesList(testSiteId, 7);
      expect(articles?.articles.some((a) => a.path === testPath)).toBe(true);

      const detail = await getArticleDetail(testSiteId, testPath, 7);
      expect(detail?.title).toBe("E2E Reading Depth Test");
      expect(detail?.summary.readCount).toBe(1);
      expect(detail?.summary.skimCount).toBe(0);
      expect(detail?.sections).toHaveLength(2);
      expect(detail?.sections[1]?.medianDwellMs).toBe(45_000);
      expect(detail?.sections[1]?.words).toBe(280);
    }
  });
});
