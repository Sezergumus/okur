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

declare global {
  interface Window {
    okur?: OkurPublicApi;
  }
}
