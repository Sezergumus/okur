// SPDX-License-Identifier: AGPL-3.0-only
// Display helpers for a daily visitor hash: a stable pseudonym, a short code,
// and an offline Notionists portrait SVG (CC0 1.0 by Zoish via DiceBear).
// The hash rotates every day (daily salt, no cookies), so the same person gets
// a new name and avatar tomorrow.
import { createAvatar } from "@dicebear/core";
import * as notionists from "@dicebear/notionists";

const ADJECTIVES = [
  "Amber", "Quiet", "Swift", "Patient", "Curious", "Steady", "Bright", "Gentle",
  "Bold", "Careful", "Keen", "Calm", "Lucid", "Nimble", "Wry", "Earnest",
  "Restless", "Sharp", "Wandering", "Sleepy", "Brisk", "Dusty", "Mellow", "Clever",
  "Tidy", "Rusty", "Silver", "Inky", "Frank", "Plucky", "Sunny", "Thrifty",
];

const NOUNS = [
  "Miner", "Reader", "Lantern", "Quill", "Burrow", "Margin", "Folio", "Ledger",
  "Inkwell", "Bookmark", "Owl", "Badger", "Footnote", "Index", "Pamphlet", "Scroll",
  "Atlas", "Compass", "Candle", "Notebook", "Pencil", "Tunnel", "Almanac", "Gazette",
  "Courier", "Lamplighter", "Archivist", "Typesetter", "Binder", "Scribe", "Glossary", "Satchel",
];

// Match Okur's warm paper & ink palette instead of pure #fff / #000.
const AVATAR_PAPER = "#faf7f0";
const AVATAR_INK = "#191714";

function hexInt(hash: string, start: number, len: number): number {
  const n = Number.parseInt(hash.slice(start, start + len), 16);
  return Number.isFinite(n) ? n : 0;
}

export function visitorName(hash: string): string {
  return `${ADJECTIVES[hexInt(hash, 0, 2) % ADJECTIVES.length]} ${NOUNS[hexInt(hash, 2, 2) % NOUNS.length]}`;
}

export function visitorCode(hash: string): string {
  return hash.slice(0, 6);
}

/**
 * Deterministically generates an isolated SVG data URI for a visitor hash.
 * Rendered offline on the server so no third-party avatar requests are made,
 * and encoded as a data URI so internal SVG mask IDs never collide across rows.
 */
export function visitorAvatarDataUri(hash: string): string {
  const raw = createAvatar(notionists, {
    seed: hash,
    scale: 110,
  }).toString();

  const themed = raw
    .replace(/<metadata[\s\S]*?<\/metadata>/, "")
    .replace(/#fff(?:fff)?\b/gi, AVATAR_PAPER)
    .replace(/#000(?:000)?\b/gi, AVATAR_INK);

  return `data:image/svg+xml;base64,${Buffer.from(themed, "utf8").toString("base64")}`;
}

/** Visitor hashes are lowercase hex digests; reject anything else in URLs. */
export function isVisitorHash(value: string | undefined): value is string {
  return typeof value === "string" && /^[0-9a-f]{16,128}$/.test(value);
}
