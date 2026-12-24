# Changelog

All notable changes to **Okur Analytics** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-12-24

### Added
- `docker/compose.yml` starts Okur and PostgreSQL from the published image, without cloning or building.
- An illustrated README, with the longer guides moved to `docs/self-hosting.md` and `docs/development.md`.

### Changed
- Menus, checkboxes, tooltips and scrollbars in the dashboard are drawn in its own style instead of the browser's.
- Choosing another site shows its name at once, before its page has loaded.

## [0.1.0] - 2026-12-24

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
  - Illustrated day and night dashboard drawn around one ground line: what was read lies below it, what was skimmed or left early stays on the surface, and yellow only ever means read to the end. It works on desktop, tablet and phone.
  - `24h`/`7d`/`30d`/`90d` windows made of whole UTC hours or days and compared with the window before, per-site section filters and `readingWpm` thresholds, click-to-filter breakdowns that show how many visits read to the end, section dwell per article (`Time spent` / `Per 100 words`), daily visitor timelines, `Ctrl K` search, and CSV/JSON export.
  - Multi-site management UI (`/dashboard/sites`) with setup snippets, live **Send test hit / Check live traffic** verification, one-click `?notrack=1` links, plus `pnpm site:add` and upsert-only `pnpm site:sync` (`okur.yml`).
  - Dual dashboard security modes: local-only (`OKUR_DASHBOARD=1`) and password-protected remote mode (`OKUR_DASHBOARD_PASSWORD` + signed `HttpOnly` cookie at `/login`).
  - Optional per-site public read-only shared links (`/share/[token]`).
  - Retention pruning via `pnpm db:prune` and `CRON_SECRET`-protected `/api/cron/prune`.
- **Self-Hosting & Launch:**
  - Multi-stage production `Dockerfile`, single-command `docker-compose.yml` (`collector + postgres`), and GHCR multi-arch publish workflow.
  - Illustrated landing page (`website/`) that measures your own visit with Okur's reading rule, with GitHub Pages deployment workflow.
  - Open-source governance: split MIT / AGPL-3.0-only licensing, `CONTRIBUTING.md`, `CLA.md`, and `SECURITY.md`.
