// SPDX-License-Identifier: AGPL-3.0-only
// Interactive client-side logic for the Okur Analytics Editorial Ink promotion site.
// Classic IIFE so it runs identically on both https:// and local file:/// double-click.
(() => {
  "use strict";

  const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];

  // Real Okur daily personas (exact ADJECTIVES + NOUNS & Notionists ink portraits)
  const PERSONAS = [
    {
      id: "curious-owl",
      name: "Curious Owl",
      code: "#a4f9c2",
      avatar: "./assets/avatars/curious-owl.svg",
    },
    {
      id: "quiet-lantern",
      name: "Quiet Lantern",
      code: "#7c2e19",
      avatar: "./assets/avatars/quiet-lantern.svg",
    },
    {
      id: "patient-archivist",
      name: "Patient Archivist",
      code: "#3b8a91",
      avatar: "./assets/avatars/patient-archivist.svg",
    },
    {
      id: "amber-quill",
      name: "Amber Quill",
      code: "#5e91c4",
      avatar: "./assets/avatars/amber-quill.svg",
    },
    {
      id: "inky-scribe",
      name: "Inky Scribe",
      code: "#92d0a7",
      avatar: "./assets/avatars/inky-scribe.svg",
    },
    {
      id: "wandering-folio",
      name: "Wandering Folio",
      code: "#c83f12",
      avatar: "./assets/avatars/wandering-folio.svg",
    },
    {
      id: "calm-lamplighter",
      name: "Calm Lamplighter",
      code: "#19a7e3",
      avatar: "./assets/avatars/calm-lamplighter.svg",
    },
    {
      id: "swift-badger",
      name: "Swift Badger",
      code: "#f104e8",
      avatar: "./assets/avatars/swift-badger.svg",
    },
  ];

  // A4: Real Reader Story Timelines (matching /dashboard/visitor)
  const READER_STORIES = [
    {
      id: "quiet-lantern",
      name: "Quiet Lantern",
      code: "#7c2e19",
      avatar: "./assets/avatars/quiet-lantern.svg",
      device: "macOS · Safari · Germany",
      engaged: "4m 12s",
      reads: "2 / 2",
      events: "1",
      rosterSub: "Hacker News · 4m 12s · Read",
      summary: "From Hacker News. Read two essays and copied a snippet.",
      steps: [
        { kind: "arrival", time: "14:02", main: "Arrived from Hacker News", meta: "referrer: news.ycombinator.com" },
        { kind: "read", time: "14:02", main: "Read “Measuring real reading without cookies”", badge: "Read ✓", badgeCls: "read", meta: "engaged 2m 54s · scrolled 98% · paused 1m 05s on #reading-line" },
        { kind: "event", time: "14:05", main: "Triggered custom event copy_snippet", badge: "event", badgeCls: "event", meta: "props: { tab: 'next', format: 'tsx' }" },
        { kind: "read", time: "14:06", main: "Read “Keeping a reading tracker under 3 KB”", badge: "Read ✓", badgeCls: "read", meta: "engaged 1m 18s · scrolled 100%" },
      ],
    },
    {
      id: "amber-quill",
      name: "Amber Quill",
      code: "#5e91c4",
      avatar: "./assets/avatars/amber-quill.svg",
      device: "Linux · Firefox · Türkiye",
      engaged: "5m 40s",
      reads: "2 / 2",
      events: "2",
      rosterSub: "Returned after 2h · 2 events",
      summary: "Returned two hours later to export CSV data.",
      steps: [
        { kind: "arrival", time: "09:14", main: "Arrived directly", meta: "Session 1 · /blog/postgres-without-lock-in" },
        { kind: "read", time: "09:14", main: "Read “Standard Postgres without vendor lock-in”", badge: "Read ✓", badgeCls: "read", meta: "engaged 3m 22s · paused 1m 01s on #compute-math" },
        { kind: "arrival", time: "11:28", main: "Returned for Session 2 (after 2h 14m away)", meta: "Same UTC day salt · zero cookies" },
        { kind: "event", time: "11:30", main: "Triggered download_benchmark", badge: "event", badgeCls: "event", meta: "props: { file: 'results.csv' }" },
      ],
    },
    {
      id: "swift-badger",
      name: "Swift Badger",
      code: "#f104e8",
      avatar: "./assets/avatars/swift-badger.svg",
      device: "iOS · Mobile Safari · United Kingdom",
      engaged: "14s",
      reads: "0 / 1",
      events: "0",
      rosterSub: "LinkedIn · 14s · Skimmed",
      summary: "Hit the footer in 14s. Classic tools counted a read; Okur marked Skimmed.",
      steps: [
        { kind: "arrival", time: "17:41", main: "Arrived from LinkedIn", meta: "utm_source: linkedin · mobile viewport" },
        { kind: "skim", time: "17:41", main: "Skimmed “Measuring real reading without cookies”", badge: "Skimmed", badgeCls: "skim", meta: "engaged 14s · scrolled 100% · reached end below 2m 34s threshold" },
      ],
    },
    {
      id: "inky-scribe",
      name: "Inky Scribe",
      code: "#92d0a7",
      avatar: "./assets/avatars/inky-scribe.svg",
      device: "Windows · Chrome · Canada",
      engaged: "3m 02s",
      reads: "1 / 1",
      events: "1",
      rosterSub: "GitHub · paused on #reading-line",
      summary: "From GitHub README. Spent half the visit on #reading-line.",
      steps: [
        { kind: "arrival", time: "19:08", main: "Arrived from GitHub", meta: "referrer: github.com/Sezergumus/okur" },
        { kind: "read", time: "19:08", main: "Read “Measuring real reading without cookies”", badge: "Read ✓", badgeCls: "read", meta: "engaged 3m 02s · paused 1m 24s on #reading-line" },
        { kind: "event", time: "19:11", main: "Triggered deploy_click", badge: "event", badgeCls: "event", meta: "props: { target: 'docker-compose' }" },
      ],
    },
  ];

  const ARTICLES = [
    {
      id: "measuring-real-reading",
      shortLabel: "Measuring real reading",
      path: "/blog/measuring-real-reading",
      title: "Measuring real reading without cookies",
      words: 1480,
      visitors: 412,
      views: 538,
      deltaVisitors: "+14%",
      deltaRead: "+6 pt",
      deltaEngaged: "+18s",
      medianEngagedSec: 214,
      medianScroll: 92,
      rawSamples: [
        ...Array.from({ length: 18 }, () => ({ reachedEnd: true, ms: 320_000 })),
        ...Array.from({ length: 24 }, () => ({ reachedEnd: true, ms: 240_000 })),
        ...Array.from({ length: 19 }, () => ({ reachedEnd: true, ms: 185_000 })),
        ...Array.from({ length: 16 }, () => ({ reachedEnd: true, ms: 145_000 })),
        ...Array.from({ length: 14 }, () => ({ reachedEnd: true, ms: 112_000 })),
        ...Array.from({ length: 18 }, () => ({ reachedEnd: true, ms: 72_000 })),
        ...Array.from({ length: 12 }, () => ({ reachedEnd: true, ms: 38_000 })),
        ...Array.from({ length: 34 }, () => ({ reachedEnd: false, ms: 54_000 })),
      ],
      sections: [
        { id: "why-pageviews-lie", title: "Why pageviews lie about attention", words: 190, reachPct: 100, medianSec: 29, p75Sec: 44 },
        { id: "engaged-time", title: "Defining honest engaged time", words: 260, reachPct: 91, medianSec: 46, p75Sec: 68 },
        { id: "reading-line", title: "The 40% reading line & section tunnels", words: 340, reachPct: 84, medianSec: 65, p75Sec: 94 },
        { id: "capping-beacons", title: "Capping forged beacons server-side", words: 290, reachPct: 76, medianSec: 52, p75Sec: 79 },
        { id: "query-classification", title: "Classifying read vs. skim at query time", words: 240, reachPct: 72, medianSec: 38, p75Sec: 55 },
        { id: "footprint", title: "Keeping the footprint under 3 KB", words: 160, reachPct: 68, medianSec: 22, p75Sec: 34 },
      ],
      daily14: [
        { day: "Dec 9", visitors: 22, views: 29 },
        { day: "Dec 10", visitors: 31, views: 40 },
        { day: "Dec 11", visitors: 28, views: 36 },
        { day: "Dec 12", visitors: 46, views: 61, pin: "Published" },
        { day: "Dec 13", visitors: 58, views: 79 },
        { day: "Dec 14", visitors: 41, views: 52 },
        { day: "Dec 15", visitors: 29, views: 37 },
        { day: "Dec 16", visitors: 34, views: 44 },
        { day: "Dec 17", visitors: 49, views: 64 },
        { day: "Dec 18", visitors: 67, views: 88, pin: "HN spike" },
        { day: "Dec 19", visitors: 53, views: 71 },
        { day: "Dec 20", visitors: 38, views: 49 },
        { day: "Dec 21", visitors: 44, views: 58 },
        { day: "Dec 22", visitors: 52, views: 68 },
      ],
    },
    {
      id: "postgres-no-lock-in",
      shortLabel: "Standard Postgres",
      path: "/blog/postgres-without-lock-in",
      title: "Standard Postgres without vendor lock-in",
      words: 1120,
      visitors: 286,
      views: 364,
      deltaVisitors: "+9%",
      deltaRead: "+4 pt",
      deltaEngaged: "+11s",
      medianEngagedSec: 158,
      medianScroll: 88,
      rawSamples: [
        ...Array.from({ length: 20 }, () => ({ reachedEnd: true, ms: 220_000 })),
        ...Array.from({ length: 22 }, () => ({ reachedEnd: true, ms: 160_000 })),
        ...Array.from({ length: 18 }, () => ({ reachedEnd: true, ms: 118_000 })),
        ...Array.from({ length: 14 }, () => ({ reachedEnd: true, ms: 88_000 })),
        ...Array.from({ length: 16 }, () => ({ reachedEnd: true, ms: 46_000 })),
        ...Array.from({ length: 30 }, () => ({ reachedEnd: false, ms: 42_000 })),
      ],
      sections: [
        { id: "one-dialect", title: "Why one SQL dialect beats two", words: 210, reachPct: 100, medianSec: 25, p75Sec: 39 },
        { id: "isolate-driver", title: "Isolating the driver inside src/db", words: 295, reachPct: 89, medianSec: 44, p75Sec: 63 },
        { id: "compute-math", title: "Compute-hour math on serverless tiers", words: 380, reachPct: 79, medianSec: 61, p75Sec: 89 },
        { id: "pg-dump", title: "Boring monthly backups with pg_dump", words: 235, reachPct: 71, medianSec: 24, p75Sec: 36 },
      ],
      daily14: [
        { day: "Dec 9", visitors: 15, views: 19 },
        { day: "Dec 10", visitors: 19, views: 25 },
        { day: "Dec 11", visitors: 24, views: 31 },
        { day: "Dec 12", visitors: 21, views: 27 },
        { day: "Dec 13", visitors: 33, views: 43, pin: "Newsletter" },
        { day: "Dec 14", visitors: 29, views: 36 },
        { day: "Dec 15", visitors: 18, views: 24 },
        { day: "Dec 16", visitors: 26, views: 33 },
        { day: "Dec 17", visitors: 38, views: 49 },
        { day: "Dec 18", visitors: 42, views: 54, pin: "LinkedIn" },
        { day: "Dec 19", visitors: 31, views: 39 },
        { day: "Dec 20", visitors: 22, views: 29 },
        { day: "Dec 21", visitors: 27, views: 35 },
        { day: "Dec 22", visitors: 34, views: 44 },
      ],
    },
    {
      id: "under-3kb-tracker",
      shortLabel: "Under 3 KB tracker",
      path: "/blog/under-3kb-tracker",
      title: "Keeping a reading tracker under 3 KB gzip",
      words: 890,
      visitors: 194,
      views: 249,
      deltaVisitors: "+21%",
      deltaRead: "+8 pt",
      deltaEngaged: "+9s",
      medianEngagedSec: 132,
      medianScroll: 96,
      rawSamples: [
        ...Array.from({ length: 24 }, () => ({ reachedEnd: true, ms: 180_000 })),
        ...Array.from({ length: 20 }, () => ({ reachedEnd: true, ms: 124_000 })),
        ...Array.from({ length: 16 }, () => ({ reachedEnd: true, ms: 92_000 })),
        ...Array.from({ length: 14 }, () => ({ reachedEnd: true, ms: 62_000 })),
        ...Array.from({ length: 12 }, () => ({ reachedEnd: true, ms: 34_000 })),
        ...Array.from({ length: 18 }, () => ({ reachedEnd: false, ms: 31_000 })),
      ],
      sections: [
        { id: "zero-deps", title: "Zero dependencies & IIFE bundling", words: 220, reachPct: 100, medianSec: 28, p75Sec: 41 },
        { id: "sendbeacon", title: "text/plain sendBeacon (zero CORS preflight)", words: 280, reachPct: 92, medianSec: 48, p75Sec: 70 },
        { id: "ignore-dnt", title: "data-okur-ignore, DNT & GPC in 200 bytes", words: 210, reachPct: 86, medianSec: 36, p75Sec: 52 },
        { id: "ci-budget", title: "Failing CI at 3,072 bytes gzip", words: 180, reachPct: 81, medianSec: 21, p75Sec: 33 },
      ],
      daily14: [
        { day: "Dec 9", visitors: 11, views: 15 },
        { day: "Dec 10", visitors: 14, views: 18 },
        { day: "Dec 11", visitors: 16, views: 21 },
        { day: "Dec 12", visitors: 18, views: 23 },
        { day: "Dec 13", visitors: 22, views: 29 },
        { day: "Dec 14", visitors: 19, views: 24 },
        { day: "Dec 15", visitors: 13, views: 17 },
        { day: "Dec 16", visitors: 17, views: 22 },
        { day: "Dec 17", visitors: 25, views: 32 },
        { day: "Dec 18", visitors: 29, views: 37, pin: "Release v0.1" },
        { day: "Dec 19", visitors: 24, views: 31 },
        { day: "Dec 20", visitors: 16, views: 20 },
        { day: "Dec 21", visitors: 21, views: 27 },
        { day: "Dec 22", visitors: 26, views: 34 },
      ],
    },
  ];

  const INSTALL_SNIPPETS = {
    docker: `# Clone and launch Postgres 16 + Okur Collector + protected dashboard
git clone https://github.com/Sezergumus/okur.git
cd okur

OKUR_DASHBOARD_PASSWORD="choose-a-strong-password" docker compose up -d --build

# Open http://localhost:3000/login to create your first site`,

    script: `<!-- 1. Add the 2.9 KB tracker to <head> -->
<script
  defer
  src="https://okur.example.com/okur.js"
  data-site="my-blog"
  data-respect-dnt="true"
></script>

<!-- 2. Mark your article root + end sentinel for reading depth -->
<article data-okur-article>
  <section><h2 id="intro">Introduction</h2><p>...</p></section>
  <aside data-okur-ignore>Table of contents excluded from word count</aside>
  <div data-okur-end aria-hidden="true"></div>
</article>`,

    next: `npm install okur

// app/layout.tsx
import { OkurScript } from "okur/next";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <OkurScript
          site="my-blog"
          endpoint="https://okur.example.com/api/e"
          respectDnt
        />
      </body>
    </html>
  );
}

// app/blog/[slug]/page.tsx
import { OkurArticle, OkurEnd } from "okur/next";

<OkurArticle words={post.wordCount}>
  {content}
  <OkurEnd />
</OkurArticle>`,

    yaml: `# okur.yml: optional GitOps / Docker sync (upsert-only, never deletes)
sites:
  - id: my-blog
    name: My Technical Blog
    domains:
      - example.com
      - www.example.com
      - "*.preview.example.com"
    readingWpm: 230
    sections:
      - id: blog
        label: Blog
        prefix: /blog
        isArticle: true
      - id: notes
        label: Notes
        prefix: /notes

# Sync into PostgreSQL:
# pnpm site:sync`,
  };

  function fmtDur(sec) {
    const s = Math.max(0, Math.round(sec));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r === 0 ? `${m}m` : `${m}m ${r}s`;
  }

  function fmtClock(sec) {
    const total = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // -------------------------------------------------------------------------
  // B3: Theme Toggle (Daylight Paper <-> Night Lamp) synced across header, hero stage, footer & Alt+M

  const themeBtn = document.getElementById("theme-toggle");
  const footerThemeBtn = document.getElementById("footer-theme-btn");
  const stageLampBtn = document.getElementById("stage-lamp-toggle");
  const themePillLabel = document.getElementById("theme-pill-label");
  const footerThemeLabel = document.getElementById("footer-theme-label");
  const stageLampLabel = document.getElementById("stage-lamp-label");

  function syncThemeLabels() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (themePillLabel) themePillLabel.textContent = isDark ? "Daylight" : "Night Lamp";
    if (footerThemeLabel) {
      footerThemeLabel.textContent = isDark ? "Switch to Daylight Paper" : "Turn on Night Lamp";
    }
    if (stageLampBtn) stageLampBtn.setAttribute("aria-pressed", String(isDark));
    if (stageLampLabel) {
      stageLampLabel.textContent = isDark ? "Night Lamp ON" : "Turn on Night Lamp";
    }
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("okur.theme", next);
    } catch {
      // Ignore storage errors.
    }
    syncThemeLabels();
  }

  themeBtn?.addEventListener("click", toggleTheme);
  footerThemeBtn?.addEventListener("click", toggleTheme);
  stageLampBtn?.addEventListener("click", toggleTheme);

  window.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m") {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      toggleTheme();
    }
  });

  syncThemeLabels();

  // -------------------------------------------------------------------------
  // B1: Your Ephemeral Daily Persona (Synced across Hero, Floating Dock, Live Tab & Bottom Report Card!)

  let youPersonaIdx = 0;
  const heroPersonaCard = document.getElementById("hero-persona-card");
  const youAvatarImg = document.getElementById("you-avatar-img");
  const youNameEl = document.getElementById("you-name");
  const youCodeEl = document.getElementById("you-code");
  const cardAvatarImg = document.getElementById("card-avatar-img");
  const cardNameEl = document.getElementById("card-name");
  const cardCodeEl = document.getElementById("card-code");
  const stageYouNameEl = document.getElementById("stage-you-name");
  const drawerYouTitleEl = document.getElementById("drawer-you-title");
  const telYouShortEl = document.getElementById("tel-you-short");

  function renderYouPersona(animate = false) {
    const p = PERSONAS[youPersonaIdx % PERSONAS.length];
    if (animate && heroPersonaCard) {
      heroPersonaCard.dataset.rolling = "true";
      setTimeout(() => {
        if (heroPersonaCard) heroPersonaCard.dataset.rolling = "false";
      }, 200);
    }
    if (youAvatarImg) youAvatarImg.src = p.avatar;
    if (youNameEl) youNameEl.textContent = p.name;
    if (youCodeEl) youCodeEl.textContent = p.code;
    if (cardAvatarImg) cardAvatarImg.src = p.avatar;
    if (cardNameEl) cardNameEl.textContent = p.name;
    if (cardCodeEl) cardCodeEl.textContent = p.code;
    if (stageYouNameEl) stageYouNameEl.textContent = p.name;
    if (drawerYouTitleEl) drawerYouTitleEl.textContent = `${p.name}'s live ledger`;
    if (telYouShortEl) telYouShortEl.textContent = p.name;
  }

  function rollPersona() {
    youPersonaIdx = (youPersonaIdx + 1) % PERSONAS.length;
    renderYouPersona(true);
  }

  document.getElementById("reroll-persona-btn")?.addEventListener("click", rollPersona);
  document.getElementById("card-reroll-btn")?.addEventListener("click", rollPersona);
  renderYouPersona(false);

  // -------------------------------------------------------------------------
  // Hero Open-Paper Essay Sheet: One-Click "With Okur" vs. "Other tools" Toggle

  const heroPaperStage = document.getElementById("hero-paper-stage");
  const heroOthersOverlay = document.getElementById("hero-others-overlay");
  const heroStageKicker = document.getElementById("hero-stage-kicker");
  const heroPaperFootNote = document.getElementById("hero-paper-foot-note");
  const heroPaperFlipBtn = document.getElementById("hero-paper-flip-btn");
  const heroLensBtns = Array.from(document.querySelectorAll("[data-hero-lens]"));

  function setHeroLens(view) {
    const next = view === "others" ? "others" : "okur";
    if (heroPaperStage) heroPaperStage.dataset.view = next;
    if (heroOthersOverlay) {
      heroOthersOverlay.setAttribute("aria-hidden", String(next !== "others"));
    }
    heroLensBtns.forEach((btn) => {
      if (btn.classList.contains("hero-lens-btn")) {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-hero-lens") === next));
      }
    });
    if (heroStageKicker) {
      heroStageKicker.textContent =
        next === "others"
          ? "WHAT CLASSIC ANALYTICS RECORDS · SAME 3 VISITORS"
          : "SAME 3 VISITORS · ALL REACHED THE END";
    }
    if (heroPaperFootNote) {
      heroPaperFootNote.textContent =
        next === "others"
          ? "3 flat pageviews · zero signal on who read"
          : "2 read deeply · 1 skimmed · 0 cookies";
    }
    if (heroPaperFlipBtn) {
      heroPaperFlipBtn.textContent =
        next === "others" ? "Switch back to Okur ←" : "See what other tools show →";
    }
  }

  heroLensBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setHeroLens(btn.getAttribute("data-hero-lens") || "okur");
    });
  });

  heroPaperFlipBtn?.addEventListener("click", () => {
    const current = heroPaperStage?.dataset.view || "okur";
    setHeroLens(current === "others" ? "okur" : "others");
  });

  setHeroLens("okur");

  // -------------------------------------------------------------------------
  // Notched Stage Tabs (Reader Stories | Article Margin | Your Live Session)

  const stageTabBtns = Array.from(document.querySelectorAll("[data-stage-tab]"));
  const stagePanels = {
    stories: document.getElementById("stage-panel-stories"),
    article: document.getElementById("stage-panel-article"),
    live: document.getElementById("stage-panel-live"),
  };

  function selectStageTab(key) {
    stageTabBtns.forEach((b) => {
      b.setAttribute("aria-selected", String(b.getAttribute("data-stage-tab") === key));
    });
    Object.entries(stagePanels).forEach(([panelKey, el]) => {
      if (!el) return;
      const active = panelKey === key;
      el.dataset.active = String(active);
      el.hidden = !active;
    });
  }

  stageTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectStageTab(btn.getAttribute("data-stage-tab") || "stories");
    });
  });

  document.getElementById("header-clock-btn")?.addEventListener("click", () => {
    document.getElementById("report-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // -------------------------------------------------------------------------
  // A1 + A4 + B4: Reader Stories Roster & Timeline

  let activeStoryId = READER_STORIES[0].id;
  const storiesRosterEl = document.getElementById("stories-roster");
  const storyAvatarEl = document.getElementById("story-avatar");
  const storyCodeEl = document.getElementById("story-code");
  const storyDeviceEl = document.getElementById("story-device");
  const storyNameEl = document.getElementById("story-name");
  const storySummaryEl = document.getElementById("story-summary");
  const storyEngagedEl = document.getElementById("story-engaged");
  const storyReadsEl = document.getElementById("story-reads");
  const storyEventsEl = document.getElementById("story-events");
  const storyTimelineEl = document.getElementById("story-timeline");

  function renderStoryDetail(id) {
    activeStoryId = id;
    const story = READER_STORIES.find((s) => s.id === id) || READER_STORIES[0];
    storiesRosterEl?.querySelectorAll(".roster-btn").forEach((b) => {
      b.setAttribute("aria-selected", String(b.getAttribute("data-story-id") === story.id));
    });
    if (storyAvatarEl) storyAvatarEl.src = story.avatar;
    if (storyCodeEl) storyCodeEl.textContent = story.code;
    if (storyDeviceEl) storyDeviceEl.textContent = story.device;
    if (storyNameEl) storyNameEl.textContent = story.name;
    if (storySummaryEl) storySummaryEl.textContent = story.summary;
    if (storyEngagedEl) storyEngagedEl.textContent = story.engaged;
    if (storyReadsEl) storyReadsEl.textContent = story.reads;
    if (storyEventsEl) storyEventsEl.textContent = story.events;
    if (storyTimelineEl) {
      storyTimelineEl.innerHTML = story.steps
        .map(
          (st) => `
          <li class="story-step" data-kind="${st.kind}">
            <div>
              <div class="story-step-main">
                ${escapeHtml(st.main)}
                ${st.badge ? `<span class="story-badge story-badge-${st.badgeCls}">${escapeHtml(st.badge)}</span>` : ""}
              </div>
              <div class="story-step-meta">${escapeHtml(st.meta)}</div>
            </div>
            <time class="story-step-time">${st.time}</time>
          </li>`
        )
        .join("");
    }
  }

  if (storiesRosterEl) {
    storiesRosterEl.innerHTML = READER_STORIES.map(
      (s) => `
      <button type="button" class="roster-btn" role="option" data-story-id="${s.id}" aria-selected="${s.id === activeStoryId}">
        <img src="${s.avatar}" alt="" width="40" height="40" />
        <div>
          <div class="roster-name">${s.name}</div>
          <div class="roster-sub">${s.rosterSub}</div>
        </div>
      </button>`
    ).join("");
    storiesRosterEl.querySelectorAll(".roster-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        renderStoryDetail(btn.getAttribute("data-story-id") || READER_STORIES[0].id);
      });
    });
  }
  renderStoryDetail(activeStoryId);

  // Clicking any reader card in the Hero bottom peek jumps straight into their story!
  document.querySelectorAll("[data-jump-persona]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-jump-persona") || READER_STORIES[0].id;
      selectStageTab("stories");
      renderStoryDetail(id);
      document.getElementById("sandbox")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // -------------------------------------------------------------------------
  // Live Client-Side Self-Telemetry + B5 Digging Tunnel Rail + C2 Report Card

  const lineOverlay = document.getElementById("reading-line-overlay");
  const lineActiveSection = document.getElementById("line-active-section");
  const lineToggle = document.getElementById("line-toggle");
  const stageLineToggle = document.getElementById("stage-line-toggle");
  const telEngaged = document.getElementById("tel-engaged");
  const telScroll = document.getElementById("tel-scroll");
  const telExpandBtn = document.getElementById("telemetry-expand");
  const telDock = document.querySelector(".telemetry-dock");
  const telDrawer = document.getElementById("telemetry-drawer");
  const telSectionBars = document.getElementById("tel-section-bars");
  const stageSectionBars = document.getElementById("stage-section-bars");
  const telDrawerActive = document.getElementById("tel-drawer-active");
  const telVerdict = document.getElementById("tel-verdict");
  const headerClockVal = document.getElementById("header-clock-val");
  const inkClockHand = document.getElementById("ink-clock-hand");
  const stageTelEngaged = document.getElementById("stage-tel-engaged");
  const stageTelScroll = document.getElementById("stage-tel-scroll");
  const stageTelVerdict = document.getElementById("stage-tel-verdict");
  const stageTelActive = document.getElementById("stage-tel-active");
  const tunnelFill = document.getElementById("tunnel-rail-fill");
  const tunnelDigger = document.getElementById("tunnel-digger");
  const railLinks = Array.from(document.querySelectorAll("[data-rail-target]"));

  // C2 Report Card live elements
  const cardEngagedEl = document.getElementById("card-engaged");
  const cardScrollEl = document.getElementById("card-scroll");
  const cardFavoriteEl = document.getElementById("card-favorite");
  const cardVerdictStamp = document.getElementById("card-verdict-stamp");
  const cardVerdictText = document.getElementById("card-verdict-text");
  const cardQuipEl = document.getElementById("card-quip");

  const demoSections = Array.from(document.querySelectorAll("[data-demo-section]")).map((el) => ({
    el,
    id: el.getAttribute("data-demo-section") || "#hero",
    label: el.getAttribute("data-section-label") || "#hero",
  }));

  const sectionDwellMs = Object.fromEntries(demoSections.map((s) => [s.id, 0]));

  let lineVisible = false;
  function setLineVisible(next) {
    lineVisible = next;
    lineOverlay?.setAttribute("data-visible", String(next));
    lineToggle?.setAttribute("aria-pressed", String(next));
    if (lineToggle) lineToggle.textContent = next ? "Hide line" : "40% line";
    stageLineToggle?.setAttribute("aria-pressed", String(next));
    if (stageLineToggle) {
      stageLineToggle.textContent = next ? "Hide 40% reading line" : "Show 40% reading line";
    }
  }

  lineToggle?.addEventListener("click", () => setLineVisible(!lineVisible));
  stageLineToggle?.addEventListener("click", () => setLineVisible(!lineVisible));

  function setDrawerOpen(open) {
    telDrawer?.setAttribute("data-open", String(open));
    telDrawer?.setAttribute("aria-hidden", String(!open));
    telExpandBtn?.setAttribute("aria-expanded", String(open));
  }

  telExpandBtn?.addEventListener("click", () => {
    const isOpen = telDrawer?.getAttribute("data-open") === "true";
    setDrawerOpen(!isOpen);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && telDrawer?.getAttribute("data-open") === "true") {
      setDrawerOpen(false);
    }
  });

  function buildLiveDwellMarkup() {
    return demoSections
      .map(
        (s) => `
        <div class="drawer-sec-row" data-sec-row="${s.id}" data-active="false">
          <span class="drawer-sec-name">${s.label}</span>
          <span class="drawer-sec-track"><span class="drawer-sec-fill" style="transform:scaleX(0.02)"></span></span>
          <span class="drawer-sec-time">0s</span>
        </div>`
      )
      .join("");
  }

  if (telSectionBars) telSectionBars.innerHTML = buildLiveDwellMarkup();
  if (stageSectionBars) stageSectionBars.innerHTML = buildLiveDwellMarkup();

  let localEngagedMs = 0;
  let maxScrollPct = 0;
  let lastTick = Date.now();
  let lastInput = Date.now();
  let lastEngagedStr = "";
  let lastClockStr = "";
  let lastScrollStr = "";
  let lastSectionId = "";
  let scrollRaf = 0;

  function markInput() {
    lastInput = Date.now();
  }

  function updateDwellList(container, activeId, maxSecMs) {
    if (!container) return;
    for (const s of demoSections) {
      const row = container.querySelector(`[data-sec-row="${s.id}"]`);
      if (!row) continue;
      const ms = sectionDwellMs[s.id] || 0;
      row.setAttribute("data-active", String(activeId === s.id));
      const fill = row.querySelector(".drawer-sec-fill");
      const time = row.querySelector(".drawer-sec-time");
      if (fill) {
        const scale = ms > 0 ? Math.max(0.05, ms / maxSecMs) : 0.02;
        fill.style.transform = `scaleX(${scale.toFixed(3)})`;
      }
      if (time) time.textContent = fmtDur(ms / 1000);
    }
  }

  function updateTelemetry() {
    scrollRaf = 0;
    const now = Date.now();
    const dt = Math.min(Math.max(0, now - lastTick), 1200);
    lastTick = now;
    const isEngaged = document.visibilityState !== "hidden" && now - lastInput <= 15_000;

    const vh = Math.max(1, window.innerHeight || 1);
    const docH = Math.max(vh, document.documentElement.scrollHeight || vh);
    const maxY = Math.max(1, docH - vh);
    const curProgress = Math.min(1, Math.max(0, window.scrollY / maxY));
    const pct = Math.min(100, Math.max(0, Math.round(((window.scrollY + vh) / docH) * 100)));
    if (pct > maxScrollPct) maxScrollPct = pct;

    // Reveal floating bottom-left telemetry dock once user scrolls past Hero (or when 40% line / drawer is open)
    if (telDock) {
      const drawerOpen = telDrawer?.getAttribute("data-open") === "true";
      const showDock = window.scrollY > 110 || lineVisible || drawerOpen;
      telDock.setAttribute("data-visible", String(showDock));
    }

    // B5: Move the little miner smoothly down the right-edge tunnel rail!
    if (tunnelFill) {
      tunnelFill.style.transform = `scaleY(${Math.max(0.06, curProgress).toFixed(3)})`;
    }
    if (tunnelDigger) {
      tunnelDigger.style.transform = `translateY(${Math.round(curProgress * 224)}px)`;
    }

    const lineY = vh * 0.4;
    let active = demoSections[0];
    for (const s of demoSections) {
      const r = s.el.getBoundingClientRect();
      if (r.top <= lineY && r.bottom >= lineY) {
        active = s;
        break;
      }
    }

    if (isEngaged) {
      localEngagedMs += dt;
      if (active) {
        sectionDwellMs[active.id] = (sectionDwellMs[active.id] || 0) + dt;
      }
    }

    const secTotal = localEngagedMs / 1000;
    const nextEngaged = fmtDur(secTotal);
    const nextClock = fmtClock(secTotal);
    const nextScroll = `${maxScrollPct}%`;

    if (nextEngaged !== lastEngagedStr) {
      lastEngagedStr = nextEngaged;
      if (telEngaged) telEngaged.textContent = nextEngaged;
      if (stageTelEngaged) stageTelEngaged.textContent = nextEngaged;
      if (cardEngagedEl) cardEngagedEl.textContent = nextEngaged;
    }
    if (nextClock !== lastClockStr) {
      lastClockStr = nextClock;
      if (headerClockVal) headerClockVal.textContent = nextClock;
      if (inkClockHand) {
        const deg = (Math.floor(secTotal) % 60) * 6;
        inkClockHand.style.transform = `rotate(${deg}deg)`;
      }
    }
    if (nextScroll !== lastScrollStr) {
      lastScrollStr = nextScroll;
      if (telScroll) telScroll.textContent = nextScroll;
      if (stageTelScroll) stageTelScroll.textContent = nextScroll;
      if (cardScrollEl) cardScrollEl.textContent = nextScroll;
    }

    if (active && active.id !== lastSectionId) {
      lastSectionId = active.id;
      if (lineActiveSection) lineActiveSection.textContent = active.label;
      if (telDrawerActive) telDrawerActive.textContent = active.label;
      if (stageTelActive) stageTelActive.textContent = active.label;
      railLinks.forEach((link) => {
        if (link.getAttribute("data-rail-target") === active.id) {
          link.setAttribute("aria-current", "true");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    }

    // Find favorite / slowest section for C2 Report Card
    let favSec = demoSections[0];
    for (const s of demoSections) {
      if ((sectionDwellMs[s.id] || 0) > (sectionDwellMs[favSec.id] || 0)) {
        favSec = s;
      }
    }
    if (cardFavoriteEl && favSec) {
      cardFavoriteEl.textContent = favSec.label;
    }

    const maxSecMs = Math.max(3000, ...Object.values(sectionDwellMs));
    updateDwellList(telSectionBars, active?.id, maxSecMs);
    updateDwellList(stageSectionBars, active?.id, maxSecMs);

    // Live verdict + witty C2 Report Card copy
    const reachedCard = maxScrollPct >= 78;
    const isDeepRead = reachedCard && secTotal >= 18;
    if (telVerdict) {
      if (!isEngaged) telVerdict.textContent = "Paused (idle)";
      else if (isDeepRead) telVerdict.textContent = "Classified: Read";
      else if (reachedCard) telVerdict.textContent = "Classified: Skim";
      else telVerdict.textContent = "Reading live";
    }
    if (stageTelVerdict) {
      stageTelVerdict.textContent = isDeepRead ? "Read ✓" : reachedCard ? "Skimmed" : "Reading";
    }

    if (cardVerdictStamp && cardVerdictText && cardQuipEl) {
      if (isDeepRead) {
        cardVerdictStamp.dataset.verdict = "read";
        cardVerdictText.textContent = "Read ✓";
        cardQuipEl.textContent = `Deep reader. ${nextEngaged} engaged, paused longest on ${favSec.label}.`;
      } else if (reachedCard) {
        cardVerdictStamp.dataset.verdict = "skim";
        cardVerdictText.textContent = "Skimmed";
        cardQuipEl.textContent = `Fast scroller. You reached the bottom in ${nextEngaged}.`;
      } else {
        cardVerdictStamp.dataset.verdict = "read";
        cardVerdictText.textContent = "In progress";
        cardQuipEl.textContent = `Measured locally in your browser with zero cookies and zero requests.`;
      }
    }
  }

  function scheduleScrollTelemetry() {
    if (scrollRaf) return;
    scrollRaf = window.requestAnimationFrame(updateTelemetry);
  }

  ["scroll", "pointermove", "pointerdown", "keydown", "touchstart", "wheel"].forEach((evt) => {
    window.addEventListener(evt, markInput, { passive: true });
  });
  window.addEventListener("scroll", scheduleScrollTelemetry, { passive: true });
  setInterval(updateTelemetry, 500);
  updateTelemetry();

  // -------------------------------------------------------------------------
  // Interactive Article Margin Ledger + Polar Inspector + Pinned Chart

  let activeArticleId = ARTICLES[0].id;
  let wpm = 230;
  let dwellMode = "total";
  let chartDays = 14;
  let inspectedSectionId = ARTICLES[0].sections[2].id;
  const openSections = new Set(["reading-line"]);

  const articleTabsEl = document.getElementById("sandbox-article-tabs");
  const pathEl = document.getElementById("sandbox-article-path");
  const titleEl = document.getElementById("sandbox-article-title");
  const metaEl = document.getElementById("sandbox-article-meta");
  const kpiVisitorsEl = document.getElementById("kpi-visitors");
  const kpiViewsEl = document.getElementById("kpi-views");
  const kpiReadRateEl = document.getElementById("kpi-read-rate");
  const kpiReadSubEl = document.getElementById("kpi-read-sub");
  const kpiEngagedEl = document.getElementById("kpi-engaged");
  const kpiScrollEl = document.getElementById("kpi-scroll");
  const kpiDeltaVisitorsEl = document.getElementById("kpi-delta-visitors");
  const kpiDeltaReadEl = document.getElementById("kpi-delta-read");
  const kpiDeltaEngagedEl = document.getElementById("kpi-delta-engaged");
  const kpiDeltaScrollEl = document.getElementById("kpi-delta-scroll");
  const wpmSlider = document.getElementById("wpm-slider");
  const wpmValue = document.getElementById("wpm-value");
  const outcomeBarEl = document.getElementById("outcome-bar");
  const segReadEl = document.getElementById("seg-read");
  const segSkimEl = document.getElementById("seg-skim");
  const segLeftEl = document.getElementById("seg-left");
  const legReadEl = document.getElementById("leg-read");
  const legSkimEl = document.getElementById("leg-skim");
  const legLeftEl = document.getElementById("leg-left");
  const outcomeFormulaEl = document.getElementById("outcome-formula");
  const specRuleCondEl = document.getElementById("spec-rule-cond");
  const inspSecTagEl = document.getElementById("insp-sec-tag");
  const inspSecTitleEl = document.getElementById("insp-sec-title");
  const inspDwellEl = document.getElementById("insp-dwell");
  const inspPaceEl = document.getElementById("insp-pace");
  const inspReachEl = document.getElementById("insp-reach");
  const marginScaleLabelEl = document.getElementById("margin-scale-label");
  const marginList = document.getElementById("margin-list");
  const trafficSvg = document.getElementById("traffic-svg");
  const chartLegend = document.getElementById("chart-legend");
  const chartWrap = document.getElementById("chart-wrap");
  const chartTooltip = document.getElementById("chart-tooltip");

  function getActiveArticle() {
    return ARTICLES.find((a) => a.id === activeArticleId) || ARTICLES[0];
  }

  function initArticleTabs() {
    if (!articleTabsEl) return;
    articleTabsEl.innerHTML = "";
    for (const art of ARTICLES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "article-tab-btn";
      btn.dataset.articleId = art.id;
      btn.textContent = art.shortLabel;
      btn.setAttribute("aria-pressed", String(art.id === activeArticleId));
      btn.addEventListener("click", () => {
        if (activeArticleId === art.id) return;
        activeArticleId = art.id;
        inspectedSectionId = art.sections[Math.min(2, art.sections.length - 1)].id;
        syncArticleTabs();
        renderSandboxFull();
      });
      articleTabsEl.appendChild(btn);
    }
  }

  function syncArticleTabs() {
    articleTabsEl?.querySelectorAll("button[data-article-id]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-article-id") === activeArticleId));
    });
  }

  function computeOutcomes(art, currentWpm) {
    const minReadMs = (0.4 * art.words * 60_000) / currentWpm;
    let read = 0;
    let skim = 0;
    let left = 0;
    for (const sample of art.rawSamples) {
      if (!sample.reachedEnd) left += 1;
      else if (sample.ms >= minReadMs) read += 1;
      else skim += 1;
    }
    const total = read + skim + left;
    const readPct = Math.round((read / total) * 100);
    const skimPct = Math.round((skim / total) * 100);
    const leftPct = Math.max(0, 100 - readPct - skimPct);
    return { readPct, skimPct, leftPct, minReadSec: Math.round(minReadMs / 1000) };
  }

  function updatePolarInspector(art) {
    const sec = art.sections.find((s) => s.id === inspectedSectionId) || art.sections[0];
    if (!sec) return;
    if (inspSecTagEl) inspSecTagEl.textContent = `#${sec.id}`;
    if (inspSecTitleEl) inspSecTitleEl.textContent = sec.title;
    if (inspDwellEl) inspDwellEl.textContent = `${fmtDur(sec.medianSec)} / ${fmtDur(sec.p75Sec)}`;
    if (inspPaceEl) inspPaceEl.textContent = `${((sec.medianSec / sec.words) * 100).toFixed(1)}s / 100w`;
    if (inspReachEl) inspReachEl.textContent = `${sec.reachPct}% of views`;
  }

  function updateOutcomeAndKpis(art) {
    const out = computeOutcomes(art, wpm);
    const estMin = (art.words / wpm).toFixed(1);

    if (pathEl) pathEl.textContent = art.path;
    if (titleEl) titleEl.textContent = art.title;
    if (metaEl) {
      metaEl.textContent = `${art.words.toLocaleString()} words · ~${estMin} min @ ${wpm} wpm · read threshold ${fmtDur(out.minReadSec)}`;
    }
    if (wpmValue) wpmValue.textContent = `${wpm} wpm`;
    wpmSlider?.setAttribute("aria-valuetext", `${wpm} words per minute`);
    outcomeBarEl?.setAttribute(
      "aria-label",
      `Reading outcomes: Read ${out.readPct}%, Skimmed ${out.skimPct}%, Left early ${out.leftPct}%`
    );

    if (kpiVisitorsEl) kpiVisitorsEl.textContent = art.visitors.toLocaleString();
    if (kpiViewsEl) kpiViewsEl.textContent = `${art.views.toLocaleString()} total views`;
    if (kpiReadRateEl) kpiReadRateEl.textContent = `${out.readPct}%`;
    if (kpiReadSubEl) kpiReadSubEl.textContent = `${out.skimPct}% skimmed · ${out.leftPct}% left early`;
    if (kpiEngagedEl) kpiEngagedEl.textContent = fmtDur(art.medianEngagedSec);
    if (kpiScrollEl) kpiScrollEl.textContent = `${art.medianScroll}%`;
    if (kpiDeltaVisitorsEl) kpiDeltaVisitorsEl.textContent = art.deltaVisitors;
    if (kpiDeltaReadEl) kpiDeltaReadEl.textContent = art.deltaRead;
    if (kpiDeltaEngagedEl) kpiDeltaEngagedEl.textContent = art.deltaEngaged;
    if (kpiDeltaScrollEl) kpiDeltaScrollEl.textContent = "depth";

    if (segReadEl) {
      segReadEl.style.flexGrow = String(out.readPct);
      segReadEl.title = `Read ${out.readPct}%`;
    }
    if (segSkimEl) {
      segSkimEl.style.flexGrow = String(out.skimPct);
      segSkimEl.title = `Skimmed ${out.skimPct}%`;
    }
    if (segLeftEl) {
      segLeftEl.style.flexGrow = String(out.leftPct);
      segLeftEl.title = `Left early ${out.leftPct}%`;
    }

    if (legReadEl) legReadEl.textContent = `${out.readPct}%`;
    if (legSkimEl) legSkimEl.textContent = `${out.skimPct}%`;
    if (legLeftEl) legLeftEl.textContent = `${out.leftPct}%`;
    if (outcomeFormulaEl) {
      outcomeFormulaEl.textContent = `Read ≥ ${fmtDur(out.minReadSec)} + end sentinel`;
    }
    if (specRuleCondEl) {
      specRuleCondEl.textContent = `Reached end + ${fmtDur(out.minReadSec)}`;
    }

    updatePolarInspector(art);
  }

  function renderSandboxFull() {
    const art = getActiveArticle();
    updateOutcomeAndKpis(art);
    renderMarginList(art);
    renderTrafficChart(art);
  }

  function halfShaft(pct) {
    return 2.5 + (Math.max(0, Math.min(100, pct)) / 100) * 11;
  }

  function sectionMetrics(art) {
    const vals = art.sections.map((s) =>
      dwellMode === "per100" ? (s.medianSec / s.words) * 100 : s.medianSec
    );
    const p75s = art.sections.map((s) =>
      dwellMode === "per100" ? (s.p75Sec / s.words) * 100 : s.p75Sec
    );
    const maxScale = Math.max(...p75s, ...vals, 1);
    let peakIdx = 0;
    vals.forEach((v, i) => {
      if (v > vals[peakIdx]) peakIdx = i;
    });
    return { vals, p75s, maxScale, peakIdx };
  }

  function renderMarginList(art) {
    if (!marginList) return;
    marginList.innerHTML = "";

    const { vals, p75s, maxScale, peakIdx } = sectionMetrics(art);
    if (marginScaleLabelEl) {
      marginScaleLabelEl.textContent =
        dwellMode === "per100"
          ? `Pace /100w · ${maxScale.toFixed(0)}s`
          : `Scale ${fmtDur(maxScale)}`;
    }

    art.sections.forEach((sec, idx) => {
      const reachPct = sec.reachPct;
      const prevReach = idx === 0 ? Math.max(reachPct, 100) : art.sections[idx - 1].reachPct;
      const nextReach =
        idx < art.sections.length - 1
          ? art.sections[idx + 1].reachPct
          : Math.max(10, reachPct * 0.85);

      const topH = halfShaft((prevReach + reachPct) / 2);
      const midH = halfShaft(reachPct);
      const botH = halfShaft((reachPct + nextReach) / 2);

      const funnelPoints = `${(18 - topH).toFixed(1)},0 ${(18 + topH).toFixed(1)},0 ${(18 + midH).toFixed(1)},50 ${(18 + botH).toFixed(1)},100 ${(18 - botH).toFixed(1)},100 ${(18 - midH).toFixed(1)},50`;
      const leftWall = `${(18 - topH).toFixed(1)},0 ${(18 - midH).toFixed(1)},50 ${(18 - botH).toFixed(1)},100`;
      const rightWall = `${(18 + topH).toFixed(1)},0 ${(18 + midH).toFixed(1)},50 ${(18 + botH).toFixed(1)},100`;

      const metric = vals[idx];
      const p75 = p75s[idx];
      const barScale = Math.max(0.06, metric / maxScale);
      const p75Scale = Math.max(barScale, Math.min(1, p75 / maxScale));
      const isPeak = idx === peakIdx;
      const isOpen = openSections.has(sec.id);
      const isInspected = sec.id === inspectedSectionId;

      const valLabel =
        dwellMode === "per100" ? `${metric.toFixed(1)}s` : fmtDur(sec.medianSec);

      const row = document.createElement("div");
      row.className = "margin-row";
      row.dataset.open = String(isOpen);
      row.dataset.activeInsp = String(isInspected);

      row.innerHTML = `
        <span class="tunnel-col" aria-hidden="true" title="${reachPct}% of readers reached this section">
          <svg class="tunnel-svg" viewBox="0 0 36 100" preserveAspectRatio="none">
            <polygon points="${funnelPoints}" class="tunnel-shaft" />
            <polyline points="${leftWall}" class="tunnel-wall" />
            <polyline points="${rightWall}" class="tunnel-wall" />
          </svg>
          <span class="tunnel-node" data-peak="${isPeak}"></span>
        </span>
        <div class="margin-row-body">
          <button type="button" class="margin-trigger" aria-expanded="${isOpen}">
            <span class="margin-title-col">
              <span class="margin-heading-line">
                <span class="margin-idx">${ROMAN[idx] || idx + 1}</span>
                <span class="margin-sec-title">${sec.title}</span>
                ${isPeak ? `<span class="peak-tag">${dwellMode === "per100" ? "Densest" : "Slowest"}</span>` : ""}
              </span>
              <div class="margin-sec-meta">${reachPct}% reached · #${sec.id} · ${sec.words}w</div>
            </span>
            <span class="margin-bar-track">
              <span class="margin-bar-p75" style="transform:scaleX(${p75Scale.toFixed(3)})"></span>
              <span class="margin-bar-fill" style="transform:scaleX(${barScale.toFixed(3)})"></span>
            </span>
            <span class="margin-val">${valLabel}</span>
            <span class="margin-chevron" aria-hidden="true">›</span>
          </button>
          <div class="margin-detail" aria-hidden="${!isOpen}">
            <div class="margin-detail-inner">
              <div class="margin-detail-box">
                <span>Median: <strong>${fmtDur(sec.medianSec)}</strong></span>
                <span>P75 dwell: <strong>${fmtDur(sec.p75Sec)}</strong></span>
                <span>Pace: <strong>${((sec.medianSec / sec.words) * 100).toFixed(1)}s / 100w</strong></span>
                <span>Reach: <strong>${reachPct}%</strong></span>
              </div>
            </div>
          </div>
        </div>
      `;

      row.querySelector(".margin-trigger")?.addEventListener("click", () => {
        if (openSections.has(sec.id)) openSections.delete(sec.id);
        else openSections.add(sec.id);
        inspectedSectionId = sec.id;
        const nextOpen = openSections.has(sec.id);
        row.dataset.open = String(nextOpen);
        row.querySelector(".margin-trigger")?.setAttribute("aria-expanded", String(nextOpen));
        row.querySelector(".margin-detail")?.setAttribute("aria-hidden", String(!nextOpen));
        marginList.querySelectorAll(".margin-row").forEach((r) => {
          r.dataset.activeInsp = String(r === row);
        });
        updatePolarInspector(art);
      });

      marginList.appendChild(row);
    });
  }

  function renderTrafficChart(art) {
    if (!trafficSvg) return;
    const series = art.daily14.slice(-chartDays);
    const w = 420;
    const h = 194;
    const padL = 28;
    const padR = 14;
    const padT = 26;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxY = Math.max(...series.map((d) => Math.max(d.views, d.visitors)), 10);

    const slotW = plotW / Math.max(1, series.length);
    const barW = Math.max(4, Math.min(18, slotW * 0.54));
    const xAt = (i) => padL + i * slotW + slotW / 2;
    const yAt = (v) => padT + plotH - (v / maxY) * plotH;
    const baselineY = padT + plotH;

    const visLine = series
      .map((d, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(d.visitors).toFixed(1)}`)
      .join(" ");
    const areaPath = `${visLine} L${xAt(series.length - 1).toFixed(1)},${baselineY.toFixed(1)} L${xAt(0).toFixed(1)},${baselineY.toFixed(1)} Z`;

    const gridLines = [0, 0.5, 1]
      .map((ratio) => {
        const y = (padT + plotH * (1 - ratio)).toFixed(1);
        const val = Math.round(maxY * ratio);
        return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${ratio === 0 ? "var(--rule-strong)" : "var(--rule)"}" stroke-dasharray="${ratio === 0 ? "none" : "2 3"}" />
                <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" font-family="var(--font-mono)" font-size="9" fill="var(--ink-muted)">${val}</text>`;
      })
      .join("");

    const viewBars = series
      .map((d, i) => {
        const cx = xAt(i);
        const bh = (d.views / maxY) * plotH;
        return `<rect class="chart-bar" data-bar-idx="${i}" x="${(cx - barW / 2).toFixed(1)}" y="${(baselineY - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, bh).toFixed(1)}" rx="2" />`;
      })
      .join("");

    const eventPins = series
      .map((d, i) => {
        if (!d.pin) return "";
        const cx = xAt(i);
        const topY = 12;
        const dotY = yAt(d.visitors);
        return `
          <g pointer-events="none">
            <line x1="${cx.toFixed(1)}" y1="${topY + 4}" x2="${cx.toFixed(1)}" y2="${dotY.toFixed(1)}" stroke="var(--accent)" stroke-dasharray="2 2" opacity="0.65" />
            <circle cx="${cx.toFixed(1)}" cy="${topY}" r="3" fill="var(--accent)" />
            <text x="${(cx + 6).toFixed(1)}" y="${topY + 3}" font-family="var(--font-mono)" font-size="8" fill="var(--accent-ink)">${d.pin}</text>
          </g>`;
      })
      .join("");

    const xLabels = [0, Math.floor(series.length / 2), series.length - 1]
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .map((i) => `<text x="${xAt(i).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-family="var(--font-mono)" font-size="9" fill="var(--ink-muted)">${series[i].day}</text>`)
      .join("");

    const hitTargets = series
      .map((_, i) => {
        const rx = (padL + i * slotW).toFixed(1);
        return `<rect data-idx="${i}" x="${rx}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:crosshair" />`;
      })
      .join("");

    let peakIdx = 0;
    series.forEach((d, i) => {
      if (d.visitors > series[peakIdx].visitors) peakIdx = i;
    });
    const peak = series[peakIdx];

    trafficSvg.innerHTML = `
      <defs>
        <linearGradient id="okur-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.18" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
      </defs>
      ${gridLines}
      ${viewBars}
      ${eventPins}
      <path d="${areaPath}" fill="url(#okur-beam)" pointer-events="none" />
      <path d="${visLine}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pointer-events="none" />
      <circle cx="${xAt(peakIdx).toFixed(1)}" cy="${yAt(peak.visitors).toFixed(1)}" r="3.2" fill="var(--accent)" pointer-events="none" />
      <line id="chart-crosshair" x1="0" y1="${padT}" x2="0" y2="${baselineY}" stroke="var(--rule-strong)" stroke-dasharray="2 2" opacity="0" pointer-events="none" />
      <circle id="chart-dot" cx="0" cy="0" r="4" fill="var(--paper)" stroke="var(--accent)" stroke-width="2" opacity="0" pointer-events="none" />
      ${xLabels}
      ${hitTargets}
    `;

    const crosshair = trafficSvg.querySelector("#chart-crosshair");
    const activeDot = trafficSvg.querySelector("#chart-dot");
    let activeChartIdx = null;

    const setDefaultLegend = () => {
      if (!chartLegend) return;
      chartLegend.innerHTML = `<span class="chart-legend-item"><span class="swatch-line" aria-hidden="true"></span>Visitors (peak ${peak.visitors})</span>
        <span class="chart-legend-item"><span class="swatch-bar" aria-hidden="true"></span>Views</span>`;
    };

    const clearPoint = () => {
      activeChartIdx = null;
      crosshair?.setAttribute("opacity", "0");
      activeDot?.setAttribute("opacity", "0");
      trafficSvg.querySelectorAll(".chart-bar").forEach((bar) => bar.removeAttribute("data-active"));
      if (chartTooltip) chartTooltip.dataset.visible = "false";
      setDefaultLegend();
    };

    const showPoint = (idx) => {
      const pt = series[idx];
      if (!pt || !chartTooltip || !crosshair) return;
      activeChartIdx = idx;
      const x = xAt(idx);
      const vy = yAt(pt.visitors);
      crosshair.setAttribute("x1", String(x));
      crosshair.setAttribute("x2", String(x));
      crosshair.setAttribute("opacity", "1");
      activeDot?.setAttribute("cx", String(x));
      activeDot?.setAttribute("cy", String(vy));
      activeDot?.setAttribute("opacity", "1");
      trafficSvg.querySelectorAll(".chart-bar").forEach((bar) => {
        if (Number(bar.getAttribute("data-bar-idx")) === idx) bar.setAttribute("data-active", "true");
        else bar.removeAttribute("data-active");
      });
      if (chartLegend) {
        chartLegend.innerHTML = `<strong>${pt.day}${pt.pin ? ` · ${pt.pin}` : ""}</strong>
          <span class="chart-legend-item"><span class="swatch-line" aria-hidden="true"></span>${pt.visitors} visitors</span>
          <span class="chart-legend-item"><span class="swatch-bar" aria-hidden="true"></span>${pt.views} views</span>`;
      }
      chartTooltip.innerHTML = `<strong>${pt.day}${pt.pin ? ` · ${pt.pin}` : ""}</strong><br/>Visitors: ${pt.visitors} · Views: ${pt.views}`;
      const wrapW = chartWrap?.clientWidth || w;
      const tipW = chartTooltip.offsetWidth || 140;
      const px = Math.min(Math.max(6, (x / w) * wrapW - tipW / 2), Math.max(6, wrapW - tipW - 6));
      chartTooltip.style.transform = `translate3d(${Math.round(px)}px, 0, 0) scale(1)`;
      chartTooltip.dataset.visible = "true";
    };

    setDefaultLegend();

    trafficSvg.querySelectorAll("rect[data-idx]").forEach((rect) => {
      const idx = Number(rect.getAttribute("data-idx"));
      rect.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "touch") showPoint(idx);
      });
      rect.addEventListener("pointerdown", () => {
        if (activeChartIdx === idx) clearPoint();
        else showPoint(idx);
      });
    });

    trafficSvg.onmouseleave = clearPoint;
    trafficSvg.onblur = clearPoint;
    trafficSvg.onkeydown = (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        showPoint(activeChartIdx === null ? 0 : Math.min(series.length - 1, activeChartIdx + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        showPoint(activeChartIdx === null ? series.length - 1 : Math.max(0, activeChartIdx - 1));
      } else if (e.key === "Escape") {
        clearPoint();
      }
    };
  }

  wpmSlider?.addEventListener("input", () => {
    wpm = Number(wpmSlider.value);
    updateOutcomeAndKpis(getActiveArticle());
  });

  document.querySelectorAll("[data-dwell-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      dwellMode = btn.getAttribute("data-dwell-mode") || "total";
      document.querySelectorAll("[data-dwell-mode]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      renderMarginList(getActiveArticle());
    });
  });

  document.querySelectorAll("[data-chart-days]").forEach((btn) => {
    btn.addEventListener("click", () => {
      chartDays = Number(btn.getAttribute("data-chart-days")) || 14;
      document.querySelectorAll("[data-chart-days]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      renderTrafficChart(getActiveArticle());
    });
  });

  initArticleTabs();
  renderSandboxFull();

  // -------------------------------------------------------------------------
  // Quickstart Code Plate

  let activeInstallTab = "docker";
  const installLinesEl = document.getElementById("install-code-lines");
  const installPanelEl = document.getElementById("install-code-panel");
  const copyInstallBtn = document.getElementById("copy-install-btn");
  const installTabBtns = Array.from(document.querySelectorAll("[data-install-tab]"));

  function highlightLine(raw) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("#") || trimmed.startsWith("//") || trimmed.startsWith("<!--")) {
      return `<span class="tok-comment">${escapeHtml(raw)}</span>`;
    }
    let html = escapeHtml(raw);
    html = html.replace(/(&quot;|")([^"]*)(&quot;|")/g, '<span class="tok-string">"$2"</span>');
    html = html.replace(/(&lt;\/?[A-Za-z][A-Za-z0-9-]*)/g, '<span class="tok-tag">$1</span>');
    return html || " ";
  }

  function renderInstallSnippet() {
    if (!installLinesEl) return;
    const lines = INSTALL_SNIPPETS[activeInstallTab].split("\n");
    installLinesEl.innerHTML = lines
      .map(
        (line, i) => `
        <li class="code-line">
          <span class="code-ln">${String(i + 1).padStart(2, "0")}</span>
          <span class="code-txt">${highlightLine(line)}</span>
        </li>`
      )
      .join("");
    installPanelEl?.setAttribute("aria-labelledby", `install-tab-${activeInstallTab}`);
  }

  function selectInstallTab(tabKey, focusTab = false) {
    activeInstallTab = tabKey || "docker";
    installTabBtns.forEach((b) => {
      const selected = b.getAttribute("data-install-tab") === activeInstallTab;
      b.setAttribute("aria-selected", String(selected));
      b.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) b.focus();
    });
    renderInstallSnippet();
  }

  installTabBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      selectInstallTab(btn.getAttribute("data-install-tab") || "docker");
    });
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = installTabBtns[(idx + 1) % installTabBtns.length];
        selectInstallTab(next.getAttribute("data-install-tab") || "docker", true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = installTabBtns[(idx - 1 + installTabBtns.length) % installTabBtns.length];
        selectInstallTab(prev.getAttribute("data-install-tab") || "docker", true);
      }
    });
  });

  async function copyWithFeedback(btn, text) {
    const prev = btn.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied ✓";
    } catch {
      btn.textContent = "Copy failed";
    }
    setTimeout(() => {
      btn.textContent = prev;
    }, 1600);
  }

  copyInstallBtn?.addEventListener("click", () => {
    void copyWithFeedback(copyInstallBtn, INSTALL_SNIPPETS[activeInstallTab]);
  });

  renderInstallSnippet();
})();
