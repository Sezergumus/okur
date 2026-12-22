// SPDX-License-Identifier: AGPL-3.0-only
// Local-only demo seed script for previewing the Okur Analytics editorial dashboard.
import crypto from "node:crypto";
import { closePools, getWritePool } from "./client";
import { runMigrations } from "./migrate";

if (process.env.VERCEL_ENV === "production") {
  console.error("Refusing to seed demo data in production.");
  process.exit(1);
}

const DEMO_SITE = {
  id: "example",
  name: "Example Tech Blog",
  domains: ["example.com", "www.example.com"],
  config: {
    readingWpm: 230,
    sections: [
      { id: "blog", label: "Blog", prefix: "/blog", isArticle: true },
      { id: "guides", label: "Guides", prefix: "/guides" },
    ],
  },
};

const DEMO_ARTICLES = [
  {
    path: "/blog/measuring-real-reading",
    title: "Measuring real reading without cookies",
    words: 1480,
    sections: [
      { id: "why-pageviews-lie", title: "Why pageviews lie about attention", words: 190, baseMs: 28_000 },
      { id: "engaged-time-definition", title: "Defining honest engaged time", words: 260, baseMs: 46_000 },
      { id: "reading-line-geometry", title: "The 40% reading line and section tunnels", words: 340, baseMs: 64_000 },
      { id: "capping-forged-beacons", title: "Capping engagement against elapsed time", words: 290, baseMs: 52_000 },
      { id: "query-time-classification", title: "Classifying read vs skim at query time", words: 240, baseMs: 39_000 },
      { id: "what-comes-next", title: "Keeping the footprint under 3 KB", words: 160, baseMs: 21_000 },
    ],
  },
  {
    path: "/blog/postgres-without-lock-in",
    title: "Standard Postgres without vendor lock-in",
    words: 1120,
    sections: [
      { id: "why-postgres-only", title: "Why one SQL dialect beats two", words: 210, baseMs: 24_000 },
      { id: "isolating-the-driver", title: "Keeping the driver inside src/db", words: 295, baseMs: 42_000 },
      { id: "compute-budget-math", title: "Compute-hour math on serverless tiers", words: 380, baseMs: 58_000 },
      { id: "monthly-pg-dump", title: "Boring backups with pg_dump", words: 235, baseMs: 19_000 },
    ],
  },
];

const NON_ARTICLE_PAGES = [
  { path: "/", title: "Example Tech Blog — Home" },
  { path: "/guides", title: "Guides & Benchmarks" },
  { path: "/guides/getting-started", title: "Getting Started Guide" },
  { path: "/about", title: "About — Example Tech Blog" },
];

const SOURCES: Array<{ ref: string | null; utm: string | null; campaign?: string | null }> = [
  { ref: "linkedin.com", utm: "linkedin", campaign: "launch_post" },
  { ref: "news.ycombinator.com", utm: null },
  { ref: "github.com", utm: null },
  { ref: "google.com", utm: null },
  { ref: null, utm: "newsletter", campaign: "weekly_digest" },
  { ref: null, utm: null },
];
const COUNTRIES = ["US", "DE", "GB", "TR", "NL", "CA", "FR"];
const DEVICES = [
  { device: "desktop", browser: "Chrome", os: "macOS" },
  { device: "desktop", browser: "Firefox", os: "Windows" },
  { device: "desktop", browser: "Safari", os: "macOS" },
  { device: "mobile", browser: "Safari", os: "iOS" },
  { device: "mobile", browser: "Chrome", os: "Android" },
  { device: "tablet", browser: "Safari", os: "iOS" },
];

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function main(): Promise<void> {
  await runMigrations();
  const pool = getWritePool();
  const rand = deterministicRand(20261214);

  await pool.query(
    `INSERT INTO sites (id, name, domains, config)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name,
           domains = EXCLUDED.domains,
           config = EXCLUDED.config`,
    [DEMO_SITE.id, DEMO_SITE.name, DEMO_SITE.domains, JSON.stringify(DEMO_SITE.config)]
  );

  const now = Date.now();
  let insertedViews = 0;
  let insertedEvents = 0;

  for (let dayOffset = 20; dayOffset >= 0; dayOffset -= 1) {
    const dayBase = now - dayOffset * 86_400_000;
    const viewsToday = 14 + Math.floor(rand() * 22);
    const visitorPoolSize = Math.max(6, Math.floor(viewsToday * 0.65));

    for (let i = 0; i < viewsToday; i += 1) {
      const id = crypto.randomUUID();
      // Keep two visits on dayOffset 0 within the last 3 minutes so "active readers" is live.
      const isLiveNow = dayOffset === 0 && i < 2;
      const ts = isLiveNow
        ? new Date(now - (45_000 + i * 70_000))
        : new Date(dayBase - Math.floor(rand() * 72_000_000));
      const updatedAt = isLiveNow ? new Date(now - 20_000 * (i + 1)) : ts;

      const visitorIndex = Math.floor(rand() * visitorPoolSize);
      const visitorHash = crypto
        .createHash("sha256")
        .update(`demo-day-${dayOffset}-visitor-${visitorIndex}`)
        .digest("hex");

      const src = SOURCES[Math.floor(rand() * SOURCES.length)]!;
      const country = COUNTRIES[Math.floor(rand() * COUNTRIES.length)]!;
      const dev = DEVICES[Math.floor(rand() * DEVICES.length)]!;

      const isArticle = rand() < 0.62;
      if (isArticle) {
        const article = DEMO_ARTICLES[rand() < 0.65 ? 0 : 1]!;
        const roll = rand();
        let reachedEnd = false;
        let maxScroll = 35;
        let engagedMs = 0;
        const sections: Record<string, { ms: number; title: string; words: number; order: number }> = {};

        const mode = roll < 0.44 ? "read" : roll < 0.72 ? "skim" : "left_early";
        const stopAt =
          mode === "left_early"
            ? Math.max(1, Math.floor(rand() * (article.sections.length - 1)))
            : article.sections.length;

        article.sections.forEach((sec, idx) => {
          let ms = 0;
          if (idx < stopAt) {
            const factor =
              mode === "read"
                ? 0.7 + rand() * 0.85
                : mode === "skim"
                  ? 0.12 + rand() * 0.22
                  : 0.35 + rand() * 0.55;
            ms = Math.round(sec.baseMs * factor);
            engagedMs += ms;
          }
          sections[sec.id] = { ms, title: sec.title, words: sec.words, order: idx };
        });

        if (mode === "read" || mode === "skim") {
          reachedEnd = true;
          maxScroll = 100;
        } else {
          maxScroll = Math.min(88, Math.round((stopAt / article.sections.length) * 100));
        }

        await pool.query(
          `INSERT INTO pageviews (
            id, site_id, ts, host, path, title, referrer_host, utm_source, utm_campaign,
            country, device, browser, os, visitor_hash,
            words, engaged_ms, max_scroll, reached_end, sections, updated_at
          ) VALUES (
            $1, $2, $3, 'example.com', $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18::jsonb, $19
          )
          ON CONFLICT (id) DO NOTHING`,
          [
            id,
            DEMO_SITE.id,
            ts,
            article.path,
            article.title,
            src.ref,
            src.utm,
            src.campaign ?? null,
            country,
            dev.device,
            dev.browser,
            dev.os,
            visitorHash,
            article.words,
            engagedMs,
            maxScroll,
            reachedEnd,
            JSON.stringify(sections),
            updatedAt,
          ]
        );
        insertedViews += 1;
      } else {
        const page = NON_ARTICLE_PAGES[Math.floor(rand() * NON_ARTICLE_PAGES.length)]!;
        const engagedMs = Math.round(8_000 + rand() * 45_000);
        const maxScroll = Math.round(30 + rand() * 70);
        await pool.query(
          `INSERT INTO pageviews (
            id, site_id, ts, host, path, title, referrer_host, utm_source, utm_campaign,
            country, device, browser, os, visitor_hash,
            words, engaged_ms, max_scroll, reached_end, sections, updated_at
          ) VALUES (
            $1, $2, $3, 'example.com', $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13,
            NULL, $14, $15, false, NULL, $16
          )
          ON CONFLICT (id) DO NOTHING`,
          [
            id,
            DEMO_SITE.id,
            ts,
            page.path,
            page.title,
            src.ref,
            src.utm,
            src.campaign ?? null,
            country,
            dev.device,
            dev.browser,
            dev.os,
            visitorHash,
            engagedMs,
            maxScroll,
            updatedAt,
          ]
        );
        insertedViews += 1;

        if (page.path.startsWith("/guides") && rand() < 0.45) {
          const evRoll = rand();
          const name =
            evRoll < 0.4
              ? "download_dataset"
              : evRoll < 0.78
                ? "copy_snippet"
                : "newsletter_open";
          const props =
            name === "download_dataset"
              ? { format: rand() < 0.6 ? "csv" : "json", guide: "getting-started" }
              : name === "copy_snippet"
                ? { target: "cli", guide: "getting-started" }
                : { placement: rand() < 0.55 ? "footer" : "inline" };

          await pool.query(
            `INSERT INTO events (site_id, pageview_id, ts, name, props)
             VALUES ($1, $2, $3, $4, $5::jsonb)`,
            [DEMO_SITE.id, id, ts, name, JSON.stringify(props)]
          );
          insertedEvents += 1;
        }
      }
    }
  }

  console.log(
    `Seeded ${insertedViews} demo pageviews and ${insertedEvents} events for site "${DEMO_SITE.id}".`
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed demo data:", err);
    process.exitCode = 1;
  })
  .finally(() => closePools());
