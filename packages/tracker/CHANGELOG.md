# Changelog

All notable changes to the `okur` tracker package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-22

### Added
- Standalone `<script>` browser bundle (`dist/okur.js`, IIFE under 3 KB gzip).
- Dual ESM exports (`okur`, `okur/auto`, `okur/react`, `okur/next`, `okur/okur.js`) with generated TypeScript declarations (`.d.ts`).
- Type declarations resolve under the `bundler`, `node16`/`nodenext`, and older `node` module resolution settings, and `require("okur")` works on Node versions that can load ES modules.
- React and Next.js App Router client helpers: `<OkurScript />`, `<OkurArticle />`, `<OkurEnd />`, and `useOkur()`.
- `data-okur-ignore` attribute to exclude table-of-contents, related-post, or comment blocks from word counting and section tracking.
- `data-respect-dnt="true"` / `respectDnt: true` support for Do Not Track and Global Privacy Control.
- `?okur_debug=1` / `debug: true` / `data-debug="true"` console payload logging.
- Core privacy-first reading analytics: engaged time (visible tab + 15 s idle window), 40% reading-line section dwell, scroll depth, end sentinel, SPA History API navigation, custom events, and `?notrack=1` opt-out.
