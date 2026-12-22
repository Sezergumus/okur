// SPDX-License-Identifier: AGPL-3.0-only
// Interactive client-side logic for the Okur Analytics landing page & live sandbox.

const ARTICLES = [
  {
    id: "measuring-real-reading",
    shortLabel: "Measuring real reading",
    path: "/blog/measuring-real-reading",
    title: "Measuring real reading without cookies",
    words: 1480,
    visitors: 412,
    views: 538,
    medianEngagedSec: 214,
    medianScroll: 92,
    // Synthetic raw view outcomes (ms engaged + reachedEnd) so the WPM slider recomputes honestly!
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
      { day: "Dec 12", visitors: 46, views: 61 },
      { day: "Dec 13", visitors: 58, views: 79 },
      { day: "Dec 14", visitors: 41, views: 52 },
      { day: "Dec 15", visitors: 29, views: 37 },
      { day: "Dec 16", visitors: 34, views: 44 },
      { day: "Dec 17", visitors: 49, views: 64 },
      { day: "Dec 18", visitors: 67, views: 88 },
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
      { day: "Dec 13", visitors: 33, views: 43 },
      { day: "Dec 14", visitors: 29, views: 36 },
      { day: "Dec 15", visitors: 18, views: 24 },
      { day: "Dec 16", visitors: 26, views: 33 },
      { day: "Dec 17", visitors: 38, views: 49 },
      { day: "Dec 18", visitors: 42, views: 54 },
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
      { day: "Dec 18", visitors: 29, views: 37 },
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

# Open http://localhost:3000/login and create your first site at /dashboard/sites`,

  script: `<!-- 1. Add the 2.9 KB tracker to <head> -->
<script
  defer
  src="https://analytics.example.com/okur.js"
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
          endpoint="https://analytics.example.com/api/e"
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

  yaml: `# okur.yml — optional GitOps / Docker sync (strictly upsert-only, never deletes)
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

// ---------------------------------------------------------------------------
// Theme toggle (Paper & Ink <-> Night Reading)

const themeBtn = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

function syncThemeIcon() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  if (themeIcon) themeIcon.textContent = isDark ? "☀" : "☾";
}

themeBtn?.addEventListener("click", () => {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const next = isDark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("okur.theme", next);
  } catch {
    // Ignore storage errors.
  }
  syncThemeIcon();
});
syncThemeIcon();

// ---------------------------------------------------------------------------
// 40% Reading Line toggle & Live Local Self-Telemetry

const lineOverlay = document.getElementById("reading-line-overlay");
const lineToggle = document.getElementById("line-toggle");
const telEngaged = document.getElementById("tel-engaged");
const telScroll = document.getElementById("tel-scroll");
const telSection = document.getElementById("tel-section");

lineToggle?.addEventListener("click", () => {
  const active = lineToggle.getAttribute("aria-pressed") === "true";
  const next = !active;
  lineToggle.setAttribute("aria-pressed", String(next));
  lineOverlay?.setAttribute("data-visible", String(next));
  lineToggle.textContent = next ? "Hide 40% reading line" : "Show 40% reading line";
});

let localEngagedMs = 0;
let maxScrollPct = 0;
let lastTick = Date.now();
let lastInput = Date.now();
let lastEngagedStr = "";
let lastScrollStr = "";
let lastSectionStr = "";
let scrollRaf = 0;
const demoSections = Array.from(document.querySelectorAll("[data-demo-section]"));

function markInput() {
  lastInput = Date.now();
}

function updateTelemetry() {
  scrollRaf = 0;
  const now = Date.now();
  const dt = Math.min(Math.max(0, now - lastTick), 1500);
  lastTick = now;
  if (document.visibilityState !== "hidden" && now - lastInput <= 15_000) {
    localEngagedMs += dt;
  }

  const vh = Math.max(1, window.innerHeight || 1);
  const docH = Math.max(vh, document.documentElement.scrollHeight || vh);
  const pct = Math.min(100, Math.max(0, Math.round(((window.scrollY + vh) / docH) * 100)));
  if (pct > maxScrollPct) maxScrollPct = pct;

  const lineY = vh * 0.4;
  let activeSec = "#hero";
  for (const el of demoSections) {
    const r = el.getBoundingClientRect();
    if (r.top <= lineY && r.bottom >= lineY) {
      activeSec = el.getAttribute("data-demo-section") || "#hero";
      break;
    }
  }

  const nextEngaged = fmtDur(localEngagedMs / 1000);
  const nextScroll = `${maxScrollPct}%`;
  if (telEngaged && nextEngaged !== lastEngagedStr) {
    lastEngagedStr = nextEngaged;
    telEngaged.textContent = nextEngaged;
  }
  if (telScroll && nextScroll !== lastScrollStr) {
    lastScrollStr = nextScroll;
    telScroll.textContent = nextScroll;
  }
  if (telSection && activeSec !== lastSectionStr) {
    lastSectionStr = activeSec;
    telSection.textContent = activeSec;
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

// ---------------------------------------------------------------------------
// Interactive Reading Ledger Sandbox

let activeArticleId = ARTICLES[0].id;
let wpm = 230;
let dwellMode = "total";
let chartDays = 14;
const openSections = new Set(["reading-line"]);

const articleTabsEl = document.getElementById("sandbox-article-tabs");
const kpiVisitorsEl = document.getElementById("kpi-visitors");
const kpiViewsEl = document.getElementById("kpi-views");
const kpiReadRateEl = document.getElementById("kpi-read-rate");
const kpiReadSubEl = document.getElementById("kpi-read-sub");
const kpiEngagedEl = document.getElementById("kpi-engaged");
const kpiScrollEl = document.getElementById("kpi-scroll");
const titleEl = document.getElementById("sandbox-article-title");
const metaEl = document.getElementById("sandbox-article-meta");
const wpmSlider = document.getElementById("wpm-slider");
const wpmValue = document.getElementById("wpm-value");
const segReadEl = document.getElementById("seg-read");
const segSkimEl = document.getElementById("seg-skim");
const segLeftEl = document.getElementById("seg-left");
const legReadEl = document.getElementById("leg-read");
const legSkimEl = document.getElementById("leg-skim");
const legLeftEl = document.getElementById("leg-left");
const marginList = document.getElementById("margin-list");
const trafficSvg = document.getElementById("traffic-svg");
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
    btn.className = "seg-btn";
    btn.dataset.articleId = art.id;
    btn.textContent = art.shortLabel;
    btn.setAttribute("aria-pressed", String(art.id === activeArticleId));
    btn.addEventListener("click", () => {
      if (activeArticleId === art.id) return;
      activeArticleId = art.id;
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

// Lightweight in-place update for WPM slider drags (zero DOM teardown).
function updateOutcomeAndKpis(art) {
  const out = computeOutcomes(art, wpm);
  const estMin = (art.words / wpm).toFixed(1);

  if (titleEl) titleEl.textContent = art.title;
  if (metaEl) {
    metaEl.textContent = `${art.path} · ${art.words.toLocaleString()} words (~${estMin} min @ ${wpm} wpm · read threshold ${fmtDur(out.minReadSec)})`;
  }
  if (wpmValue) wpmValue.textContent = `${wpm} wpm`;

  if (kpiVisitorsEl) kpiVisitorsEl.textContent = art.visitors.toLocaleString();
  if (kpiViewsEl) kpiViewsEl.textContent = `${art.views.toLocaleString()} total views`;
  if (kpiReadRateEl) kpiReadRateEl.textContent = `${out.readPct}%`;
  if (kpiReadSubEl) kpiReadSubEl.textContent = `${out.skimPct}% skimmed · ${out.leftPct}% left early`;
  if (kpiEngagedEl) kpiEngagedEl.textContent = fmtDur(art.medianEngagedSec);
  if (kpiScrollEl) kpiScrollEl.textContent = `${art.medianScroll}%`;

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
}

function renderSandboxFull() {
  const art = getActiveArticle();
  updateOutcomeAndKpis(art);
  renderMarginList(art);
  renderTrafficChart(art);
}

function renderMarginList(art) {
  if (!marginList) return;
  marginList.innerHTML = "";

  const values = art.sections.map((s) =>
    dwellMode === "per100" ? (s.medianSec / s.words) * 100 : s.medianSec
  );
  const maxVal = Math.max(...values, 1);

  art.sections.forEach((sec, idx) => {
    const metric = values[idx];
    const barScale = Math.max(0.08, metric / maxVal);
    const tunnelScale = Math.max(0.3, sec.reachPct / 100);
    const isOpen = openSections.has(sec.id);

    const row = document.createElement("div");
    row.className = "margin-row";
    row.dataset.open = String(isOpen);

    const valLabel =
      dwellMode === "per100" ? `${metric.toFixed(1)}s` : fmtDur(sec.medianSec);

    row.innerHTML = `
      <button type="button" class="margin-trigger" aria-expanded="${isOpen}">
        <span class="margin-tunnel-bar" style="transform:scaleX(${tunnelScale.toFixed(3)})" title="${sec.reachPct}% of readers reached this section"></span>
        <span>
          <div class="margin-sec-title">${sec.title}</div>
          <div class="margin-sec-meta">#${sec.id} · ${sec.words}w · ${sec.reachPct}% reach</div>
        </span>
        <span class="margin-bar-track"><span class="margin-bar-fill" style="transform:scaleX(${barScale.toFixed(3)})"></span></span>
        <span class="margin-val">${valLabel}</span>
        <span class="margin-chevron" aria-hidden="true">›</span>
      </button>
      <div class="margin-detail">
        <div class="margin-detail-inner">
          <div class="margin-detail-box">
            <span>Median: <strong>${fmtDur(sec.medianSec)}</strong></span>
            <span>P75 dwell: <strong>${fmtDur(sec.p75Sec)}</strong></span>
            <span>Pace: <strong>${((sec.medianSec / sec.words) * 100).toFixed(1)}s / 100w</strong></span>
          </div>
        </div>
      </div>
    `;

    row.querySelector(".margin-trigger")?.addEventListener("click", () => {
      if (openSections.has(sec.id)) openSections.delete(sec.id);
      else openSections.add(sec.id);
      const nextOpen = openSections.has(sec.id);
      row.dataset.open = String(nextOpen);
      row.querySelector(".margin-trigger")?.setAttribute("aria-expanded", String(nextOpen));
    });

    marginList.appendChild(row);
  });
}

function updateMarginModeInPlace(art) {
  if (!marginList) return;
  const rows = marginList.querySelectorAll(".margin-row");
  if (rows.length !== art.sections.length) {
    renderMarginList(art);
    return;
  }
  const values = art.sections.map((s) =>
    dwellMode === "per100" ? (s.medianSec / s.words) * 100 : s.medianSec
  );
  const maxVal = Math.max(...values, 1);

  art.sections.forEach((sec, idx) => {
    const row = rows[idx];
    if (!row) return;
    const metric = values[idx];
    const barScale = Math.max(0.08, metric / maxVal);
    const fill = row.querySelector(".margin-bar-fill");
    const valEl = row.querySelector(".margin-val");
    if (fill) fill.style.transform = `scaleX(${barScale.toFixed(3)})`;
    if (valEl) valEl.textContent = dwellMode === "per100" ? `${metric.toFixed(1)}s` : fmtDur(sec.medianSec);
  });
}

function renderTrafficChart(art) {
  if (!trafficSvg) return;
  const series = art.daily14.slice(-chartDays);
  const w = 420;
  const h = 200;
  const padL = 28;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxY = Math.max(...series.map((d) => d.views), 10);

  const xAt = (i) => padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
  const yAt = (v) => padT + plotH - (v / maxY) * plotH;

  const viewLine = series.map((d, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(d.views).toFixed(1)}`).join(" ");
  const visLine = series.map((d, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(d.visitors).toFixed(1)}`).join(" ");
  const areaPath = `${viewLine} L${xAt(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = (padT + plotH * (1 - ratio)).toFixed(1);
      const val = Math.round(maxY * ratio);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--rule)" stroke-dasharray="${ratio === 0 ? "none" : "2 3"}" />
              <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" font-family="var(--font-mono)" font-size="9" fill="var(--ink-muted)">${val}</text>`;
    })
    .join("");

  const xLabels = [0, Math.floor(series.length / 2), series.length - 1]
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .map((i) => `<text x="${xAt(i).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-family="var(--font-mono)" font-size="9" fill="var(--ink-muted)">${series[i].day}</text>`)
    .join("");

  const hitTargets = series
    .map((d, i) => {
      const cx = xAt(i).toFixed(1);
      const cy = yAt(d.views).toFixed(1);
      const stepW = plotW / Math.max(1, series.length - 1);
      const rx = Math.max(padL, Number(cx) - stepW / 2).toFixed(1);
      return `<circle cx="${cx}" cy="${cy}" r="3.2" fill="var(--accent)" />
              <rect data-idx="${i}" x="${rx}" y="${padT}" width="${stepW.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:crosshair" />`;
    })
    .join("");

  trafficSvg.innerHTML = `
    <defs>
      <linearGradient id="okur-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.18" />
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
      </linearGradient>
    </defs>
    ${gridLines}
    <path d="${areaPath}" fill="url(#okur-beam)" />
    <path d="${viewLine}" fill="none" stroke="var(--accent)" stroke-width="2" />
    <path d="${visLine}" fill="none" stroke="var(--read)" stroke-width="1.5" stroke-dasharray="3 3" />
    <line id="chart-crosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--rule-strong)" stroke-dasharray="2 2" opacity="0" />
    ${xLabels}
    ${hitTargets}
  `;

  const crosshair = trafficSvg.querySelector("#chart-crosshair");
  const showPoint = (idx) => {
    const pt = series[idx];
    if (!pt || !chartTooltip || !crosshair) return;
    const x = xAt(idx);
    crosshair.setAttribute("x1", String(x));
    crosshair.setAttribute("x2", String(x));
    crosshair.setAttribute("opacity", "1");
    chartTooltip.innerHTML = `<strong>${pt.day}</strong><br/>Views: ${pt.views} · Visitors: ${pt.visitors}`;
    const wrapW = chartWrap?.clientWidth || w;
    const tipW = chartTooltip.offsetWidth || 140;
    const px = Math.min(Math.max(6, (x / w) * wrapW - tipW / 2), Math.max(6, wrapW - tipW - 6));
    chartTooltip.style.transform = `translate3d(${Math.round(px)}px, 0, 0) scale(1)`;
    chartTooltip.dataset.visible = "true";
  };

  trafficSvg.querySelectorAll("rect[data-idx]").forEach((rect) => {
    const idx = Number(rect.getAttribute("data-idx"));
    rect.addEventListener("pointerenter", () => showPoint(idx));
    rect.addEventListener("pointerdown", () => showPoint(idx));
  });

  trafficSvg.onmouseleave = () => {
    crosshair?.setAttribute("opacity", "0");
    if (chartTooltip) chartTooltip.dataset.visible = "false";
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
    updateMarginModeInPlace(getActiveArticle());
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

// ---------------------------------------------------------------------------
// Quickstart snippet switcher & copy helpers

let activeInstallTab = "docker";
const installCodeEl = document.getElementById("install-code-body");
const copyInstallBtn = document.getElementById("copy-install-btn");

function renderInstallSnippet() {
  if (installCodeEl) {
    installCodeEl.textContent = INSTALL_SNIPPETS[activeInstallTab];
  }
}

document.querySelectorAll("[data-install-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeInstallTab = btn.getAttribute("data-install-tab") || "docker";
    document.querySelectorAll("[data-install-tab]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    renderInstallSnippet();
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

document.querySelectorAll("[data-copy-target]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-copy-target");
    const target = targetId ? document.getElementById(targetId) : null;
    if (target) {
      void copyWithFeedback(btn, target.textContent || "");
    }
  });
});

renderInstallSnippet();
