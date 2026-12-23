// SPDX-License-Identifier: AGPL-3.0-only

export const DEFAULT_READING_WPM = 230;
export const READING_WPM = DEFAULT_READING_WPM;
export const READ_FRACTION = 0.4;
export const ENGAGEMENT_GRACE_MS = 2_000;

export type ReadingOutcome = "read" | "skim" | "left_early";

export interface StoredSectionDwell {
  ms: number;
  title?: string;
  words?: number;
  order: number;
}

export type StoredSectionsMap = Record<string, StoredSectionDwell>;

export interface IncomingSection {
  id: string;
  ms: number;
  title?: string;
  words?: number;
  order: number;
}

export interface ExistingEngagementState {
  tsMs: number;
  engagedMs: number;
  maxScroll: number;
  reachedEnd: boolean;
  words: number | null;
  sections: StoredSectionsMap | null;
}

export interface IncomingEngagementUpdate {
  engagedMs: number;
  maxScroll: number;
  reachedEnd: boolean;
  words?: number;
  sections?: IncomingSection[];
}

export type MergeEngagementResult =
  | {
      ok: true;
      engagedMs: number;
      maxScroll: number;
      reachedEnd: boolean;
      words: number | null;
      sections: StoredSectionsMap | null;
    }
  | {
      ok: false;
      reason: "engagement_exceeds_elapsed" | "section_exceeds_elapsed";
    };

export function minReadMsForWords(
  words: number,
  readingWpm: number = DEFAULT_READING_WPM
): number {
  if (!Number.isFinite(words) || words <= 0) return 0;
  const wpm = Number.isFinite(readingWpm) && readingWpm > 0 ? readingWpm : DEFAULT_READING_WPM;
  return (READ_FRACTION * words * 60_000) / wpm;
}

export function classifyReading(input: {
  words: number | null;
  engagedMs: number;
  reachedEnd: boolean;
  readingWpm?: number;
}): ReadingOutcome {
  if (!input.reachedEnd) {
    return "left_early";
  }
  if (input.words !== null && input.words > 0) {
    const thresholdMs = minReadMsForWords(input.words, input.readingWpm);
    if (input.engagedMs >= thresholdMs) {
      return "read";
    }
  }
  return "skim";
}

export function mergeEngagement(
  existing: ExistingEngagementState,
  incoming: IncomingEngagementUpdate,
  nowMs: number,
  graceMs: number = ENGAGEMENT_GRACE_MS
): MergeEngagementResult {
  const elapsedMs = Math.max(0, Math.round(nowMs - existing.tsMs));
  const maxAcceptedMs = elapsedMs + graceMs;

  if (incoming.engagedMs > maxAcceptedMs) {
    return { ok: false, reason: "engagement_exceeds_elapsed" };
  }

  if (incoming.sections) {
    for (const sec of incoming.sections) {
      if (sec.ms > maxAcceptedMs) {
        return { ok: false, reason: "section_exceeds_elapsed" };
      }
    }
  }

  // Cap within elapsed time and keep monotonic maximums.
  const cappedIncomingEngaged = Math.min(incoming.engagedMs, elapsedMs);
  const nextEngagedMs = Math.max(existing.engagedMs, cappedIncomingEngaged);
  const nextMaxScroll = Math.max(existing.maxScroll, Math.min(100, Math.max(0, incoming.maxScroll)));
  const nextReachedEnd = existing.reachedEnd || incoming.reachedEnd;

  let nextWords = existing.words;
  if (incoming.words !== undefined && incoming.words > 0) {
    nextWords = existing.words !== null ? Math.max(existing.words, incoming.words) : incoming.words;
  }

  let nextSections: StoredSectionsMap | null = existing.sections ? { ...existing.sections } : null;
  if (incoming.sections && incoming.sections.length > 0) {
    if (!nextSections) nextSections = {};
    for (const sec of incoming.sections) {
      const cappedSecMs = Math.min(sec.ms, nextEngagedMs);
      // Heading IDs such as "constructor" must not resolve to Object.prototype members.
      const prev = Object.hasOwn(nextSections, sec.id) ? nextSections[sec.id] : undefined;
      const nextSecWords =
        sec.words && sec.words > 0 ? Math.max(prev?.words ?? 0, sec.words) : prev?.words;
      nextSections[sec.id] = {
        ms: Math.max(prev?.ms ?? 0, cappedSecMs),
        title: sec.title || prev?.title,
        ...(nextSecWords ? { words: nextSecWords } : {}),
        order: prev ? Math.min(prev.order, sec.order) : sec.order,
      };
    }
  }

  return {
    ok: true,
    engagedMs: nextEngagedMs,
    maxScroll: nextMaxScroll,
    reachedEnd: nextReachedEnd,
    words: nextWords,
    sections: nextSections,
  };
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
    return "0s";
  }
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) {
    return `${totalSec}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

export function humanizeSectionId(id: string): string {
  return id
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}
