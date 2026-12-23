// SPDX-License-Identifier: MIT
import type {
  CustomEventPayload,
  EngagementPayload,
  EventProps,
  InitOptions,
  OkurInstance,
  OkurPayload,
  OkurPublicApi,
  PageviewPayload,
  SectionTuple,
} from "./types";

const OPT_OUT_KEY = "okur.disabled";
const IDLE_TIMEOUT_MS = 15_000;
const TICK_INTERVAL_MS = 500;
const MAX_TICK_DELTA_MS = 2_000;
const READING_LINE_RATIO = 0.4;
const MAX_TITLE_LENGTH = 120;

interface TrackedSection {
  el: Element;
  id: string;
  title?: string;
  words?: number;
  ms: number;
}

let activeInstance: OkurInstance | null = null;

function createUuid(win: Window): string {
  const c = win.crypto;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    hex.push((bytes[i] ?? 0).toString(16).padStart(2, "0"));
  }
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

function readStorage(win: Window, key: string): string | null {
  try {
    return win.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(win: Window, key: string, value: string | null): void {
  try {
    if (value === null) {
      win.localStorage.removeItem(key);
    } else {
      win.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function sanitizeProps(raw?: Record<string, unknown>): EventProps | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const out: EventProps = {};
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= 20) break;
    if (!key || key.length > 64) continue;
    if (typeof value === "string") {
      out[key] = value.slice(0, 256);
      count += 1;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
      count += 1;
    } else if (typeof value === "boolean") {
      out[key] = value;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

function isTruthyAttr(el: Element | null | undefined, name: string): boolean {
  const val = el?.getAttribute(name);
  return val === "true" || val === "1" || val === "";
}

function isDntOrGpcEnabled(win: Window): boolean {
  const nav = win.navigator as Navigator & { globalPrivacyControl?: boolean };
  const winDnt = (win as Window & { doNotTrack?: string }).doNotTrack;
  return nav?.doNotTrack === "1" || winDnt === "1" || nav?.globalPrivacyControl === true;
}

function countWords(el: Element): number {
  const attr = el.getAttribute("data-okur-words");
  if (attr) {
    const parsed = Number.parseInt(attr, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  let target: Element = el;
  if (el.querySelector("[data-okur-ignore]")) {
    const clone = el.cloneNode(true) as Element;
    clone.querySelectorAll("[data-okur-ignore]").forEach((node) => node.remove());
    target = clone;
  }
  const text = (target.textContent || "").trim();
  if (!text) return 0;
  return text.split(/\s+/).length;
}

function findSections(article: Element): TrackedSection[] {
  let nodes = Array.from(article.children).filter((child) => child.tagName === "SECTION");
  if (nodes.length === 0) {
    nodes = Array.from(article.querySelectorAll("section"));
  }
  const seen = new Set<string>();
  const sections: TrackedSection[] = [];
  for (const el of nodes) {
    if (el.hasAttribute("data-okur-ignore") || el.closest("[data-okur-ignore]")) {
      continue;
    }
    const heading = el.querySelector("h1,h2,h3,h4,h5,h6");
    const rawId =
      (heading && heading.getAttribute("id")) ||
      el.getAttribute("id") ||
      el.getAttribute("data-okur-section") ||
      "";
    const id = rawId.trim();
    if (!id || /\s/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const title = heading
      ? (heading.textContent || "").trim().replace(/\s+/g, " ").slice(0, MAX_TITLE_LENGTH)
      : "";
    const secWords = countWords(el);
    sections.push({
      el,
      id,
      title: title || undefined,
      words: secWords > 0 ? secWords : undefined,
      ms: 0,
    });
  }
  return sections;
}

function readPageTitle(doc: Document, article: Element | null): string | undefined {
  const h1 = (article || doc).querySelector("h1");
  const raw = (h1 && h1.textContent) || doc.title || "";
  const clean = raw.trim().replace(/\s+/g, " ").slice(0, MAX_TITLE_LENGTH);
  return clean || undefined;
}

export function initOkur(options: InitOptions = {}): OkurInstance {
  const noopApi: OkurPublicApi = {
    track: () => {},
  };
  const noopInstance: OkurInstance = { api: noopApi, flush: () => {}, destroy: () => {} };

  const win = options.win ?? (typeof window !== "undefined" ? window : undefined);
  const doc = options.doc ?? (typeof document !== "undefined" ? document : undefined);
  if (!win || !doc) {
    return noopInstance;
  }

  const now = options.now ?? (() => Date.now());
  const spaScanDelayMs = options.spaScanDelayMs ?? 50;

  let queryParams: URLSearchParams | null = null;
  try {
    queryParams = new URLSearchParams(win.location.search);
    const notrack = queryParams.get("notrack");
    if (notrack === "1") {
      writeStorage(win, OPT_OUT_KEY, "1");
    } else if (notrack === "0") {
      writeStorage(win, OPT_OUT_KEY, null);
    }
  } catch {
    // Ignore malformed query strings.
  }

  const scriptEl =
    options.scriptEl ??
    doc.currentScript ??
    doc.querySelector('script[data-site][src*="okur"]');

  const debug =
    options.debug ?? (queryParams?.get("okur_debug") === "1" || isTruthyAttr(scriptEl, "data-debug"));

  const log = (...args: unknown[]): void => {
    if (debug && typeof console !== "undefined") {
      console.debug("[okur]", ...args);
    }
  };

  if (readStorage(win, OPT_OUT_KEY) === "1") {
    log("notrack");
    win.okur = noopApi;
    return noopInstance;
  }

  const respectDnt = options.respectDnt ?? isTruthyAttr(scriptEl, "data-respect-dnt");
  if (respectDnt && isDntOrGpcEnabled(win)) {
    log("dnt");
    win.okur = noopApi;
    return noopInstance;
  }

  const site = options.site?.trim() || scriptEl?.getAttribute("data-site")?.trim() || "";
  if (!site) {
    log("no-site");
    win.okur = noopApi;
    return noopInstance;
  }

  let endpoint = options.endpoint?.trim() || scriptEl?.getAttribute("data-endpoint")?.trim() || "";
  if (!endpoint) {
    const src = scriptEl?.getAttribute("src") || "";
    try {
      endpoint = `${new URL(src, win.location.href).origin}/api/e`;
    } catch {
      endpoint = "/api/e";
    }
  }

  const send = (payload: OkurPayload): void => {
    log("send", endpoint, payload);
    const body = JSON.stringify(payload);
    try {
      if (win.navigator && typeof win.navigator.sendBeacon === "function") {
        if (win.navigator.sendBeacon(endpoint, body)) {
          return;
        }
      }
    } catch {
      // Fallback to fetch keepalive below.
    }
    try {
      if (typeof win.fetch === "function") {
        void win
          .fetch(endpoint, {
            method: "POST",
            body,
            headers: { "Content-Type": "text/plain" },
            keepalive: true,
          })
          .catch(() => {});
      }
    } catch {
      // Ignore network errors silently.
    }
  };

  let pvId = "";
  let currentPath = "";
  let engagedMs = 0;
  let maxScroll = 0;
  let reachedEnd = false;
  let words: number | undefined;
  let articleEl: Element | null = null;
  let sentinelEl: Element | null = null;
  let sections: TrackedSection[] = [];
  let lastTickAt = now();
  let lastInputAt = now();
  let lastSentSig = "";
  let endObserver: IntersectionObserver | null = null;
  let spaTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  const disconnectObserver = (): void => {
    if (endObserver) {
      endObserver.disconnect();
      endObserver = null;
    }
  };

  const updateScroll = (): void => {
    const vh = Math.max(1, win.innerHeight || doc.documentElement?.clientHeight || 1);
    if (articleEl) {
      const rect = articleEl.getBoundingClientRect();
      // Detached or hidden nodes measure as all zeros and must not count as reached.
      if (rect.height <= 0) return;
      const pct = Math.round(Math.min(100, Math.max(0, ((vh - rect.top) / rect.height) * 100)));
      if (pct > maxScroll) maxScroll = pct;
      if (sentinelEl) {
        const sRect = sentinelEl.getBoundingClientRect();
        if (sRect.top <= vh && sRect.bottom >= 0) {
          reachedEnd = true;
          maxScroll = 100;
        }
      } else if (rect.bottom <= vh) {
        reachedEnd = true;
        maxScroll = 100;
      }
      return;
    }
    const scrollHeight = Math.max(
      1,
      doc.documentElement?.scrollHeight || doc.body?.scrollHeight || vh
    );
    const scrollY = win.scrollY || win.pageYOffset || 0;
    const pct = Math.round(Math.min(100, Math.max(0, ((scrollY + vh) / scrollHeight) * 100)));
    if (pct > maxScroll) maxScroll = pct;
  };

  const scanArticle = (): void => {
    disconnectObserver();
    articleEl = doc.querySelector("[data-okur-article]");
    sentinelEl = doc.querySelector("[data-okur-end]");
    if (articleEl) {
      const w = countWords(articleEl);
      words = w > 0 ? w : undefined;
      sections = findSections(articleEl);
    } else {
      words = undefined;
      sections = [];
    }

    const ObserverCtor = (win as Window & typeof globalThis).IntersectionObserver;
    if (sentinelEl && typeof ObserverCtor === "function") {
      const observer = new ObserverCtor((entries: IntersectionObserverEntry[]) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reachedEnd = true;
            maxScroll = 100;
            disconnectObserver();
            break;
          }
        }
      });
      endObserver = observer;
      observer.observe(sentinelEl);
    }
    updateScroll();
  };

  const tick = (): void => {
    const t = now();
    const dt = Math.min(Math.max(0, t - lastTickAt), MAX_TICK_DELTA_MS);
    lastTickAt = t;

    if (doc.visibilityState !== "hidden" && t - lastInputAt <= IDLE_TIMEOUT_MS && dt > 0) {
      engagedMs += dt;
      if (sections.length > 0) {
        const lineY = (win.innerHeight || 0) * READING_LINE_RATIO;
        for (const section of sections) {
          const rect = section.el.getBoundingClientRect();
          if (rect.top <= lineY && rect.bottom >= lineY) {
            section.ms += dt;
            break;
          }
        }
      }
    }
    updateScroll();
  };

  const flushEngagement = (): void => {
    if (!pvId) return;
    tick();
    const em = Math.round(engagedMs);
    const ms = Math.min(100, Math.max(0, Math.round(maxScroll)));
    const sec: SectionTuple[] | undefined =
      sections.length > 0
        ? sections.map((s): SectionTuple => {
            const rounded = Math.round(s.ms);
            if (s.words) return [s.id, rounded, s.title || "", s.words];
            return s.title ? [s.id, rounded, s.title] : [s.id, rounded];
          })
        : undefined;

    if (em === 0 && ms === 0 && !reachedEnd && (!sec || sec.every((item) => item[1] === 0))) {
      return;
    }

    const sig = `${pvId}:${em}:${ms}:${reachedEnd ? 1 : 0}:${sec ? sec.map((item) => item[1]).join(",") : ""}`;
    if (sig === lastSentSig) return;
    lastSentSig = sig;

    const payload: EngagementPayload = {
      t: "eng",
      s: site,
      id: pvId,
      em,
      ms,
      re: reachedEnd,
    };
    if (words !== undefined) payload.w = words;
    if (sec) payload.sec = sec;
    send(payload);
  };

  const startPageview = (isInitial: boolean): void => {
    pvId = createUuid(win);
    currentPath = win.location.pathname || "/";
    engagedMs = 0;
    maxScroll = 0;
    reachedEnd = false;
    lastSentSig = "";
    lastTickAt = now();
    lastInputAt = lastTickAt;

    scanArticle();

    const payload: PageviewPayload = {
      t: "pv",
      s: site,
      id: pvId,
      p: currentPath,
    };

    const pageTitle = readPageTitle(doc, articleEl);
    if (pageTitle) {
      payload.ti = pageTitle;
    }

    if (isInitial && doc.referrer) {
      payload.r = doc.referrer;
    }

    try {
      const params = new URLSearchParams(win.location.search);
      const us = params.get("utm_source")?.trim();
      const um = params.get("utm_medium")?.trim();
      const uc = params.get("utm_campaign")?.trim();
      if (us) payload.us = us;
      if (um) payload.um = um;
      if (uc) payload.uc = uc;
    } catch {
      // Ignore query parse failures.
    }

    if (words !== undefined) {
      payload.w = words;
    }

    send(payload);
  };

  const handleRouteChange = (): void => {
    if (destroyed) return;
    const nextPath = win.location.pathname || "/";
    if (nextPath === currentPath) return;
    flushEngagement();
    if (spaTimer) {
      clearTimeout(spaTimer);
      spaTimer = null;
    }
    if (spaScanDelayMs <= 0) {
      startPageview(false);
    } else {
      spaTimer = setTimeout(() => {
        spaTimer = null;
        if (!destroyed) {
          startPageview(false);
        }
      }, spaScanDelayMs);
    }
  };

  const onInput = (): void => {
    lastInputAt = now();
  };

  const onScroll = (): void => {
    lastInputAt = now();
    updateScroll();
  };

  const onVisibilityChange = (): void => {
    if (doc.visibilityState === "hidden") {
      flushEngagement();
    } else {
      lastTickAt = now();
      lastInputAt = lastTickAt;
    }
  };

  const onPageHide = (): void => {
    flushEngagement();
  };

  const onPageShow = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      startPageview(false);
    }
  };

  const origPushState = win.history.pushState;
  const origReplaceState = win.history.replaceState;

  win.history.pushState = function pushStatePatched(...args: Parameters<History["pushState"]>) {
    const result = origPushState.apply(this, args);
    handleRouteChange();
    return result;
  };

  win.history.replaceState = function replaceStatePatched(
    ...args: Parameters<History["replaceState"]>
  ) {
    const result = origReplaceState.apply(this, args);
    handleRouteChange();
    return result;
  };

  win.addEventListener("popstate", handleRouteChange);
  win.addEventListener("scroll", onScroll, { passive: true });
  win.addEventListener("pointerdown", onInput, { passive: true });
  win.addEventListener("pointermove", onInput, { passive: true });
  win.addEventListener("keydown", onInput, { passive: true });
  win.addEventListener("touchstart", onInput, { passive: true });
  win.addEventListener("wheel", onInput, { passive: true });
  doc.addEventListener("visibilitychange", onVisibilityChange);
  win.addEventListener("pagehide", onPageHide);
  win.addEventListener("pageshow", onPageShow as EventListener);

  const timer = win.setInterval(tick, TICK_INTERVAL_MS);

  const api: OkurPublicApi = {
    track: (name: string, props?: Record<string, unknown>) => {
      if (destroyed || typeof name !== "string") return;
      const trimmed = name.trim();
      if (!trimmed) return;
      const payload: CustomEventPayload = {
        t: "ev",
        s: site,
        id: pvId,
        n: trimmed,
      };
      const cleanProps = sanitizeProps(props);
      if (cleanProps) {
        payload.pr = cleanProps;
      }
      send(payload);
    },
  };

  win.okur = api;
  startPageview(true);

  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;
    win.clearInterval(timer);
    if (spaTimer) clearTimeout(spaTimer);
    disconnectObserver();
    win.history.pushState = origPushState;
    win.history.replaceState = origReplaceState;
    win.removeEventListener("popstate", handleRouteChange);
    win.removeEventListener("scroll", onScroll);
    win.removeEventListener("pointerdown", onInput);
    win.removeEventListener("pointermove", onInput);
    win.removeEventListener("keydown", onInput);
    win.removeEventListener("touchstart", onInput);
    win.removeEventListener("wheel", onInput);
    doc.removeEventListener("visibilitychange", onVisibilityChange);
    win.removeEventListener("pagehide", onPageHide);
    win.removeEventListener("pageshow", onPageShow as EventListener);
    if (activeInstance === instance) {
      activeInstance = null;
    }
  };

  const instance: OkurInstance = {
    api,
    flush: flushEngagement,
    destroy,
  };
  activeInstance = instance;
  return instance;
}

export function track(name: string, props?: Record<string, unknown>): void {
  if (activeInstance) {
    activeInstance.api.track(name, props);
  } else if (typeof window !== "undefined" && window.okur) {
    window.okur.track(name, props);
  }
}

export function flush(): void {
  activeInstance?.flush();
}

export function destroy(): void {
  activeInstance?.destroy();
}
