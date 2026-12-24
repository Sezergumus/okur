# Changelog

All notable changes to **Okur Analytics** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- The dashboard is redrawn around one ground line: what was read lies below it, what was skimmed or left early stays on the surface, and yellow only ever means read to the end. This covers every page, the shared page and the sign-in page, by day and by night, on desktop, tablet and phone.
- Sources, countries, devices, browsers and systems show how many of their article views were read, not only how many visits they sent.
- Every window is made of whole UTC days (or hours), and is compared with the same stretch of the window before.
- A page that is still open is no longer counted as left early.
- The Articles page can be limited to one section and shows how each article changed. The Visitors page counts everyone in the window and loads its list 40 at a time.

### Fixed
- Saving a site in the dashboard no longer drops article prefixes set through `okur.yml` or the CLI.

## [0.1.0] - 2026-12-22

First public open-source release of **Okur Analytics** (*Koru guards, Okur reads*).

### Security
- Failed dashboard logins are throttled, session cookies are invalidated when the password changes, and dashboard APIs reject cross-site requests.
- CSV exports neutralize spreadsheet formulas, and JSON exports omit the public share token.
- The self-hosted Postgres port is published on `127.0.0.1` only, with a configurable `OKUR_READER_PASSWORD`.
- Dashboard and landing page fonts are self-hosted, so no visitor data reaches third parties.

### Added
- **Reading Analytics Tracker (`packages/tracker` / `okur`, MIT):**
  - Drop-in `<script>` bundle (`dist/okur.js`, **2.9 KB gzip**, zero runtime dependencies).
  - Dual ESM package exports (`okur`, `okur/auto`, `okur/react`, `okur/next`, `okur/okur.js`) with generated TypeScript declarations (`.d.ts`).
  - Engaged reading time (visible tab + 15 s activity window), scroll depth, end sentinel, 40% reading-line section dwell, custom events, `data-okur-ignore`, `data-respect-dnt="true"` (DNT & Global Privacy Control), `?notrack=1` opt-out, and `?okur_debug=1`.
- **Collector & Editorial Reading Ledger (`apps/collector`, AGPL-3.0-only):**
  - `POST /api/e` ingestion with strict per-site origin allowlists (supporting `*.example.com` wildcards and opt-in `ALLOW_LOCALHOST_ORIGIN=1`), bot filtering, server-side engagement capping, and UTC daily salted SHA-256 visitor hashes.
  - Paper & Ink + Night Reading editorial dashboard with Overview KPIs, `24h`/`7d`/`30d`/`90d` windows, dynamic per-site section filters and `readingWpm` thresholds, click-to-filter cross-filtering, Article Margin Tunnel view (`Total dwell` / `Per 100 words`), Visitor daily timelines, `Cmd+K` palette, and CSV/JSON export.
  - Multi-site management UI (`/dashboard/sites`) with setup snippets, live **Send test hit / Check live traffic** verification, one-click `?notrack=1` links, plus `pnpm site:add` and upsert-only `pnpm site:sync` (`okur.yml`).
  - Dual dashboard security modes: local-only (`OKUR_DASHBOARD=1`) and password-protected remote mode (`OKUR_DASHBOARD_PASSWORD` + signed `HttpOnly` cookie at `/login`).
  - Optional per-site public read-only shared links (`/share/[token]`).
  - Retention pruning via `pnpm db:prune` and `CRON_SECRET`-protected `/api/cron/prune`.
- **Self-Hosting & Launch:**
  - Multi-stage production `Dockerfile`, single-command `docker-compose.yml` (`collector + postgres`), and GHCR multi-arch publish workflow.
  - Illustrated landing page (`website/`) that measures your own visit with Okur's reading rule, with GitHub Pages deployment workflow.
  - Open-source governance: split MIT / AGPL-3.0-only licensing, `CONTRIBUTING.md`, `CLA.md`, and `SECURITY.md`.
