// SPDX-License-Identifier: MIT

export type EventProps = Record<string, string | number | boolean>;

export type SectionTuple =
  | [id: string, ms: number]
  | [id: string, ms: number, title: string]
  | [id: string, ms: number, title: string, words: number];

export interface PageviewPayload {
  t: "pv";
  s: string;
  id: string;
  p: string;
  ti?: string;
  r?: string;
  us?: string;
  um?: string;
  uc?: string;
  w?: number;
}

export interface EngagementPayload {
  t: "eng";
  s: string;
  id: string;
  em: number;
  ms: number;
  re: boolean;
  w?: number;
  sec?: SectionTuple[];
}

export interface CustomEventPayload {
  t: "ev";
  s: string;
  id: string;
  n: string;
  pr?: EventProps;
}

export type OkurPayload = PageviewPayload | EngagementPayload | CustomEventPayload;

export interface OkurPublicApi {
  track: (name: string, props?: Record<string, unknown>) => void;
}

export interface OkurInstance {
  api: OkurPublicApi;
  flush: () => void;
  destroy: () => void;
}

export interface InitOptions {
  /** Site ID registered in Okur Analytics (overrides script data-site). */
  site?: string;
  /** Collector ingestion URL, e.g. "https://analytics.example.com/api/e" (overrides data-endpoint). */
  endpoint?: string;
  /** Skip tracking when Do Not Track or Global Privacy Control is enabled (overrides data-respect-dnt). */
  respectDnt?: boolean;
  /** Log payloads and lifecycle events to browser console (also enabled via ?okur_debug=1). */
  debug?: boolean;
  /** Advanced/testing overrides. */
  win?: Window;
  doc?: Document;
  scriptEl?: Element | null;
  now?: () => number;
  spaScanDelayMs?: number;
}

declare global {
  interface Window {
    okur?: OkurPublicApi;
  }
}
