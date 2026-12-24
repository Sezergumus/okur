# Development

## Architecture

```text
visitor browser                           collector (Vercel / Node, analytics.example.com)   PostgreSQL
okur.js (< 3 KB gzip)  --sendBeacon-->    POST /api/e                                  -->   sites, pageviews,
pageview, engagement, custom events       origin check, bot filter, UA parse,                events, salts
                                          country header, daily visitor hash                       |
                                                                                                   v
                                          /dashboard (local only, read-only role)      <-----------+
```

- `packages/tracker` (`okur`, MIT): zero-dependency browser tracker bundled with esbuild into a single IIFE under 3 KB gzip. Tracks pageviews, page/article `<h1>` titles, client-side SPA navigation, engaged time (visible tab + activity within 15 s), article & section word counts, scroll depth, end sentinel, section dwell along the 40% reading line, custom events (`window.okur.track`), and `?notrack=1` / `?notrack=0` opt-out.
- `apps/collector` (`@okur/collector`, AGPL-3.0-only): Next.js App Router collector exposing:
  - `POST /api/e`: strict origin allowlist per site, 32 KB size limit, bot filtering (`isbot`, Unlicense), own UA parser, country lookup from the `x-vercel-ip-country` or `cf-ipcountry` header, UTC daily salted SHA-256 visitor hash (IP is never stored), and monotonic engagement capping against elapsed time.
  - `GET /okur.js`: serves the built tracker bundle with ETag and cache headers.
  - `GET /api/health`: lightweight health check endpoint.
  - `/dashboard`, `/dashboard/articles`, `/dashboard/article`, `/dashboard/visitors`, `/dashboard/visitor`: editorial reading panel (`OKUR_DASHBOARD=1` and `VERCEL_ENV !== 'production'`, otherwise 404) reading exclusively through `DATABASE_READONLY_URL`, with `24h`/`7d`/`30d`/`90d` windows, per-site section filters and reading WPM thresholds, live active-reader count, click-to-filter cross-filtering, custom event property breakdowns, `Cmd+K` command palette, and CSV/JSON export.

All PostgreSQL access is isolated inside `apps/collector/src/db/` using standard SQL and plain migrations in `apps/collector/migrations/`.

## Local Development

Requirements: Node 24+, pnpm 10.26+, Docker (or any PostgreSQL 16+ database such as a Neon dev branch).

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Start local Postgres 16 only (automatically creates okur_writer and okur_reader roles)
docker compose up -d postgres

# 3. Configure environment variables
cp .env.example apps/collector/.env.local

# 4. Run plain SQL migrations (creates tables and indexes; starts with an empty sites table)
pnpm db:migrate

# 5. Optional: seed realistic local demo traffic for example.com
pnpm db:seed-demo

# 6. Build the tracker and start the local collector + dashboard
pnpm dev
```

Open `http://localhost:3000/dashboard` to view the local panel. It follows your system's light or dark setting, and `Alt M` switches between day and night.

## Verification

```bash
# Build tracker (fails if gzip >= 3072 B) and Next.js collector
pnpm build

# Typecheck all workspace packages
pnpm typecheck

# Run unit tests (tracker + collector UA parser, validation, site config, reading, hash, guard)
pnpm test

# Run Postgres end-to-end tests (requires DATABASE_URL and optionally DATABASE_READONLY_URL)
pnpm test:e2e
```
