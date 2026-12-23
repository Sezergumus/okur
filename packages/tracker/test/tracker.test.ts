// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { destroy, flush, initOkur, track } from "../src/index";
import { OkurArticle, OkurEnd } from "../src/react";
import type { OkurPayload } from "../src/types";

function makeScript(
  site = "example-blog",
  src = "https://analytics.example.com/okur.js"
): HTMLScriptElement {
  const el = document.createElement("script");
  el.setAttribute("data-site", site);
  el.setAttribute("src", src);
  return el;
}

describe("Okur Analytics tracker", () => {
  let sent: Array<{ url: string; payload: OkurPayload }> = [];
  let cleanup: Array<() => void> = [];

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    cleanup = [];
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    localStorage.clear();
    window.history.replaceState({}, "", "/");
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    Object.defineProperty(navigator, "sendBeacon", {
      configurable: true,
      value: vi.fn((url: string, data: string) => {
        sent.push({ url, payload: JSON.parse(data) as OkurPayload });
        return true;
      }),
    });
  });

  afterEach(() => {
    for (const fn of cleanup) fn();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("sends an initial pageview with UTM params to the script origin", () => {
    window.history.replaceState({}, "", "/blog/reading-analytics?utm_source=linkedin&utm_medium=social");
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("https://analytics.example.com/api/e");
    expect(sent[0]?.payload).toMatchObject({
      t: "pv",
      s: "example-blog",
      p: "/blog/reading-analytics",
      us: "linkedin",
      um: "social",
    });
  });

  it("respects ?notrack=1 and clears opt-out with ?notrack=0", () => {
    window.history.replaceState({}, "", "/?notrack=1");
    const scriptEl = makeScript();
    const inst1 = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst1.destroy);

    expect(localStorage.getItem("okur.disabled")).toBe("1");
    expect(sent).toHaveLength(0);
    window.okur?.track("should_ignore", { ok: true });
    expect(sent).toHaveLength(0);
    inst1.destroy();

    window.history.replaceState({}, "", "/?notrack=0");
    const inst2 = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst2.destroy);

    expect(localStorage.getItem("okur.disabled")).toBeNull();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.payload.t).toBe("pv");
  });

  it("tracks client-side SPA navigation via pushState and popstate", () => {
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    expect(sent).toHaveLength(1);
    const firstId = sent[0]?.payload.id;

    window.history.pushState({}, "", "/guides/getting-started");
    const pvs = sent.filter((item) => item.payload.t === "pv");
    expect(pvs).toHaveLength(2);
    expect(pvs[1]?.payload).toMatchObject({ t: "pv", p: "/guides/getting-started" });
    expect(pvs[1]?.payload.id).not.toBe(firstId);
  });

  it("accumulates engaged time, pauses after 15s idle, and tracks section dwell at 40% reading line", () => {
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 1000 });
    document.body.innerHTML = `
      <article data-okur-article>
        <h1>Measuring Real Reading</h1>
        <section id="sec-intro">
          <h2 id="intro">Introduction</h2>
          <p>${"word ".repeat(200)}</p>
        </section>
        <section id="sec-arch">
          <h2 id="architecture">Architecture</h2>
          <p>${"word ".repeat(200)}</p>
        </section>
        <div data-okur-end></div>
      </article>
    `;

    const article = document.querySelector("[data-okur-article]")!;
    const sec1 = document.getElementById("sec-intro")!;
    const sec2 = document.getElementById("sec-arch")!;
    const sentinel = document.querySelector("[data-okur-end]")!;

    vi.spyOn(article, "getBoundingClientRect").mockReturnValue({
      top: 0,
      bottom: 2000,
      height: 2000,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    // Reading line is at 400px (40% of 1000px). sec1 crosses 400px initially.
    vi.spyOn(sec1, "getBoundingClientRect").mockReturnValue({
      top: 100,
      bottom: 800,
      height: 700,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(sec2, "getBoundingClientRect").mockReturnValue({
      top: 850,
      bottom: 1900,
      height: 1050,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 850,
      toJSON: () => ({}),
    });
    vi.spyOn(sentinel, "getBoundingClientRect").mockReturnValue({
      top: 1950,
      bottom: 1960,
      height: 10,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 1950,
      toJSON: () => ({}),
    });

    let fakeNow = 10_000;
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, now: () => fakeNow, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    expect(sent[0]?.payload).toMatchObject({
      t: "pv",
      ti: "Measuring Real Reading",
      w: 405,
    });

    // Advance 5s with activity (within 15s of initial load).
    for (let i = 0; i < 10; i += 1) {
      fakeNow += 500;
      vi.advanceTimersByTime(500);
    }

    // Advance 20s with no input: should only count up to the 15s idle cutoff.
    for (let i = 0; i < 40; i += 1) {
      fakeNow += 500;
      vi.advanceTimersByTime(500);
    }

    // Flush via visibilitychange -> hidden
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));

    const eng = sent.find((item) => item.payload.t === "eng");
    expect(eng).toBeDefined();
    if (eng && eng.payload.t === "eng") {
      expect(eng.payload.em).toBe(15_000);
      expect(eng.payload.re).toBe(false);
      expect(eng.payload.ms).toBe(50);
      expect(eng.payload.sec).toEqual([
        ["intro", 15_000, "Introduction", 201],
        ["architecture", 0, "Architecture", 201],
      ]);
    }
  });

  it("sends custom events via window.okur.track with sanitized props", () => {
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    window.okur?.track("download_results", { format: "csv", rows: 120, valid: true });

    const ev = sent.find((item) => item.payload.t === "ev");
    expect(ev).toBeDefined();
    if (ev && ev.payload.t === "ev") {
      expect(ev.payload.n).toBe("download_results");
      expect(ev.payload.pr).toEqual({ format: "csv", rows: 120, valid: true });
      expect(ev.payload.id).toBe(sent[0]?.payload.id);
    }
  });

  it("falls back to keepalive fetch when sendBeacon returns false", () => {
    Object.defineProperty(navigator, "sendBeacon", {
      configurable: true,
      value: vi.fn(() => false),
    });
    const fetchSpy = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    Object.defineProperty(window, "fetch", { configurable: true, value: fetchSpy });

    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://analytics.example.com/api/e");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    expect(init.headers).toEqual({ "Content-Type": "text/plain" });
  });

  it("does not report completion for an article that is detached or hidden", () => {
    // happy-dom measures every element as all zeros, like a detached node in a browser.
    document.body.innerHTML = `<article data-okur-article><p>${"word ".repeat(50)}</p><div data-okur-end></div></article>`;
    let fakeNow = 1000;
    const inst = initOkur({ scriptEl: makeScript(), now: () => fakeNow, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    document.querySelector("article")!.remove();
    fakeNow += 1000;
    vi.advanceTimersByTime(1000);
    inst.flush();

    const eng = sent.find((item) => item.payload.t === "eng");
    expect(eng?.payload).toMatchObject({ em: 1000, ms: 0, re: false });
  });

  it("re-sends updated engagement on pagehide after returning to the tab", () => {
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    document.body.innerHTML = `<article data-okur-article><p>${"word ".repeat(50)}</p><div data-okur-end></div></article>`;
    const article = document.querySelector("[data-okur-article]")!;
    const sentinel = document.querySelector("[data-okur-end]")!;

    vi.spyOn(article, "getBoundingClientRect").mockReturnValue({
      top: 0,
      bottom: 1600,
      height: 1600,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const sentinelRect = vi.spyOn(sentinel, "getBoundingClientRect").mockReturnValue({
      top: 1500,
      bottom: 1510,
      height: 10,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 1500,
      toJSON: () => ({}),
    });

    let fakeNow = 1000;
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, now: () => fakeNow, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    fakeNow += 2000;
    vi.advanceTimersByTime(2000);

    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));

    // Return to tab, scroll to end sentinel, stay 2s more, then fire pagehide.
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));

    sentinelRect.mockReturnValue({
      top: 700,
      bottom: 710,
      height: 10,
      left: 0,
      right: 800,
      width: 800,
      x: 0,
      y: 700,
      toJSON: () => ({}),
    });
    window.dispatchEvent(new Event("scroll"));

    fakeNow += 2000;
    vi.advanceTimersByTime(2000);
    window.dispatchEvent(new Event("pagehide"));

    const engs = sent.filter((item) => item.payload.t === "eng");
    expect(engs).toHaveLength(2);
    if (engs[0]?.payload.t === "eng" && engs[1]?.payload.t === "eng") {
      expect(engs[0].payload.re).toBe(false);
      expect(engs[1].payload.re).toBe(true);
      expect(engs[1].payload.ms).toBe(100);
      expect(engs[1].payload.em).toBeGreaterThan(engs[0].payload.em);
    }
  });

  it("supports programmatic initOkur({ site, endpoint }) with module-level track, flush, destroy", () => {
    const inst = initOkur({
      site: "npm-blog",
      endpoint: "https://analytics.example.com/api/e",
      spaScanDelayMs: 0,
    });
    cleanup.push(inst.destroy);

    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("https://analytics.example.com/api/e");
    expect(sent[0]?.payload).toMatchObject({ t: "pv", s: "npm-blog" });

    track("copy_snippet", { target: "npm" });
    expect(sent.find((item) => item.payload.t === "ev")?.payload).toMatchObject({
      t: "ev",
      s: "npm-blog",
      n: "copy_snippet",
      pr: { target: "npm" },
    });

    flush();
    destroy();
    const countAfterDestroy = sent.length;
    track("ignored_after_destroy");
    expect(sent).toHaveLength(countAfterDestroy);
  });

  it("excludes [data-okur-ignore] elements from word counts and section tracking", () => {
    document.body.innerHTML = `
      <article data-okur-article>
        <h1>Real Title</h1>
        <nav data-okur-ignore>
          <h2>Table of contents</h2>
          <p>${"toc ".repeat(50)}</p>
        </nav>
        <section>
          <h2 id="intro">Introduction</h2>
          <p>${"alpha ".repeat(20)}</p>
          <aside data-okur-ignore>${"promo ".repeat(30)}</aside>
        </section>
        <section data-okur-ignore>
          <h2 id="related">Related posts</h2>
          <p>${"related ".repeat(40)}</p>
        </section>
      </article>
    `;

    let fakeNow = 1000;
    const scriptEl = makeScript();
    const inst = initOkur({ scriptEl, now: () => fakeNow, spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    // Real Title (2) + Introduction (1) + 20 * "alpha" = 23 words (all ignored blocks excluded)
    expect(sent[0]?.payload).toMatchObject({
      t: "pv",
      w: 23,
    });

    fakeNow += 1500;
    vi.advanceTimersByTime(1500);
    inst.flush();

    const eng = sent.find((item) => item.payload.t === "eng");
    expect(eng).toBeDefined();
    if (eng && eng.payload.t === "eng") {
      // Only "intro" section tracked; "related" section with data-okur-ignore is skipped; word count excludes aside.
      expect(eng.payload.sec).toEqual([["intro", 0, "Introduction", 21]]);
    }
  });

  it("honors DNT and Global Privacy Control only when data-respect-dnt or respectDnt is enabled", () => {
    Object.defineProperty(navigator, "doNotTrack", { configurable: true, value: "1" });
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: false });

    // Default (respectDnt false): still tracks.
    const instDefault = initOkur({ scriptEl: makeScript(), spaScanDelayMs: 0 });
    cleanup.push(instDefault.destroy);
    expect(sent).toHaveLength(1);
    instDefault.destroy();

    // With data-respect-dnt="true": skips tracking.
    sent = [];
    const dntScript = makeScript();
    dntScript.setAttribute("data-respect-dnt", "true");
    const instDnt = initOkur({ scriptEl: dntScript, spaScanDelayMs: 0 });
    cleanup.push(instDnt.destroy);
    expect(sent).toHaveLength(0);

    // With Global Privacy Control = true and respectDnt: true: skips tracking.
    Object.defineProperty(navigator, "doNotTrack", { configurable: true, value: "0" });
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: true });
    const instGpc = initOkur({
      site: "example-blog",
      endpoint: "https://analytics.example.com/api/e",
      respectDnt: true,
      spaScanDelayMs: 0,
    });
    cleanup.push(instGpc.destroy);
    expect(sent).toHaveLength(0);

    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: false });
  });

  it("logs payloads to console.debug when ?okur_debug=1 or debug: true is set", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    window.history.replaceState({}, "", "/blog/debug-post?okur_debug=1");

    const inst = initOkur({ scriptEl: makeScript(), spaScanDelayMs: 0 });
    cleanup.push(inst.destroy);

    expect(debugSpy).toHaveBeenCalledWith(
      "[okur]",
      "send",
      "https://analytics.example.com/api/e",
      expect.objectContaining({ t: "pv", p: "/blog/debug-post" })
    );
  });

  it("creates React article and end sentinel elements with Okur data attributes", () => {
    const articleEl = OkurArticle({ words: 1200, className: "prose", children: "Body" });
    expect(articleEl.type).toBe("article");
    expect(articleEl.props).toMatchObject({
      className: "prose",
      "data-okur-article": "",
      "data-okur-words": "1200",
    });

    const endEl = OkurEnd({ id: "post-end" });
    expect(endEl.type).toBe("div");
    expect(endEl.props).toMatchObject({
      id: "post-end",
      "aria-hidden": "true",
      "data-okur-end": "",
    });
  });
});
