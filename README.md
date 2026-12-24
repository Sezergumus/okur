# Okur Analytics

Privacy-friendly reading analytics for technical blogs: not only how many opened a post, but who actually read it, who skimmed, and where readers slowed down.

Okur Analytics is the sister product of [Koru Uptime](https://github.com/Sezergumus/koru-uptime): **Koru guards, Okur reads.**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FSezergumus%2Fokur&root-directory=apps%2Fcollector&project-name=okur-analytics&repository-name=okur-analytics&env=DATABASE_URL,OKUR_DASHBOARD_PASSWORD&envDescription=Standard%20PostgreSQL%20URL%20and%20a%20password%20to%20unlock%20the%20remote%20dashboard)

- **Landing Page:** [website/](./website) (deployed to GitHub Pages via [.github/workflows/pages.yml](./.github/workflows/pages.yml))
- **npm Tracker Package:** [`packages/tracker`](./packages/tracker) (`okur`, MIT, `< 3 KB` gzip: ESM, `okur/auto`, `okur/react`, `okur/next`)
- **Integration Snippets:** [docs/integration.md](./docs/integration.md)
- **Contributing & Governance:** [CONTRIBUTING.md](./CONTRIBUTING.md) · [CLA.md](./CLA.md) · [SECURITY.md](./SECURITY.md) · [CHANGELOG.md](./CHANGELOG.md)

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

## Licensing

This repository uses a split license model (see root [LICENSE](./LICENSE)):

- `packages/tracker/`: **MIT** ([packages/tracker/LICENSE](./packages/tracker/LICENSE))
- `apps/collector/` and everything else: **AGPL-3.0-only** ([apps/collector/LICENSE](./apps/collector/LICENSE))

Every source file includes an `SPDX-License-Identifier` header.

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

## Configuring Sites (UI, CLI, or `okur.yml`)

Fresh migrations start with an empty `sites` table, and PostgreSQL remains the single runtime source of truth. You can manage sites in three ways:

1. **Dashboard UI (`/dashboard/sites`):** Add or edit sites (allowed domains including `*.example.com` wildcards and `localhost`, `readingWpm`, dynamic `sections`), copy ready-to-paste snippets (`HTML / Astro`, `Next.js`, `npm`, article markup), run **Send test hit / Check live traffic**, and open one-click `?notrack=1` opt-out links.
2. **CLI (`pnpm site:add`):**
   ```bash
   # Interactive prompt
   pnpm site:add

   # Or non-interactive flags
   pnpm site:add --id my-blog --name "My Technical Blog" \
     --domains example.com,www.example.com,*.preview.example.com \
     --wpm 230 --section blog:Blog:/blog:article --section guides:Guides:/guides
   ```
3. **Declarative `okur.yml` (`pnpm site:sync`, upsert-only):** Copy [okur.example.yml](./okur.example.yml) to `okur.yml` and run `pnpm site:sync`. Sync strictly creates and updates sites. Removing a site from `okur.yml` **never** deletes it from PostgreSQL, protecting historical pageviews and events from `ON DELETE CASCADE`.

### Local Development Origins

For testing locally against a site whose production domains do not include `localhost`, either add `localhost` to that site's allowed domains or set `ALLOW_LOCALHOST_ORIGIN=1` in `apps/collector/.env.local` (automatically ignored when `VERCEL_ENV=production`).

### Site Config Fields

- `readingWpm` (default `230`, range `80..600`): reading speed used to compute read vs. skim thresholds at query time.
- `sections` (optional): path prefixes shown as segmented section filters in Overview, Visitors, and `Cmd+K`. Leave empty to hide the section switcher.
- `articlePrefixes` / `sections[].isArticle` (optional): any page with `data-okur-article` (`words > 0`) automatically appears under **Articles**; prefixes can optionally include paths even before word counts are recorded.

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

## Self-Hosting with Docker Compose (Single Command)

Run both PostgreSQL 16 and the Okur collector + password-protected dashboard with one command:

```bash
OKUR_DASHBOARD_PASSWORD="choose-a-strong-password" docker compose up -d --build
```

Before exposing the collector to the internet:

- Set `POSTGRES_PASSWORD` and `OKUR_READER_PASSWORD` (URL-safe characters) **before the first start**; they are applied only when the database volume is created. Postgres is published on `127.0.0.1` only.
- Set `OKUR_COLLECTOR_HOST` to your public host so generated snippets are correct.
- Put the collector behind an HTTPS reverse proxy (Caddy, nginx, Traefik) that sets `X-Forwarded-For` and `X-Forwarded-Proto`. Login throttling, visitor hashes, and secure cookies rely on them. Bind the collector port so it is reachable only through the proxy.
- Countries are recorded only when the proxy sends `cf-ipcountry` or `x-vercel-ip-country`.


- On boot, [docker/entrypoint.sh](./docker/entrypoint.sh) runs pending SQL migrations automatically and upserts sites from `/app/okur.yml` if mounted.
- Open `http://localhost:3000/login` to unlock the dashboard (signed `HttpOnly` session cookie).
- Prebuilt multi-arch images (`linux/amd64`, `linux/arm64`) are published to `ghcr.io/sezergumus/okur` on release tags.

### Dual Dashboard Modes & Public Shared Links

- **Local-only mode:** `OKUR_DASHBOARD=1` (automatically blocked whenever `VERCEL_ENV=production`).
- **Protected remote mode:** Set `OKUR_DASHBOARD_PASSWORD` to protect `/dashboard` and `/api/dashboard/*` behind `/login` on VPS, Docker, or production deployments.
- **Optional public shared links:** Enable a per-site unguessable read-only link (`/share/<token>`) from `/dashboard/sites` to share high-level traffic and reading outcomes publicly without exposing visitor timelines.

### Data Retention & Pruning

Keep database size compact on Neon Free (1 GB) or small VPS disks:

```bash
# Preview records older than 365 days without deleting
pnpm db:prune -- --days 365 --dry-run

# Delete raw pageviews/events older than 365 days and stale salts
pnpm db:prune -- --days 365
```

For scheduled pruning (e.g. Vercel Cron or host crontab), set `CRON_SECRET` and call `POST /api/cron/prune?days=365` with header `Authorization: Bearer <CRON_SECRET>`.

## Production Deployment (Vercel + Neon)

1. Provision a PostgreSQL database (for example, Neon Postgres in Frankfurt `eu-central-1` via Vercel Marketplace).
2. Deploy `apps/collector` as its own Vercel project (region `fra1` is pinned in `apps/collector/vercel.json`) and attach your collector subdomain (e.g. `analytics.example.com`).
3. Set `DATABASE_URL` in Vercel production environment variables, plus `OKUR_DASHBOARD_PASSWORD` if you want the remote dashboard. `DATABASE_READONLY_URL` is optional but recommended: without it, the dashboard reads through `DATABASE_URL`. Do **not** set `OKUR_DASHBOARD=1` in production (the guard also blocks `/dashboard` whenever `VERCEL_ENV=production`).
4. Run `pnpm db:migrate` against your production database (new tables are not created automatically on Vercel), then add your site with `pnpm site:add` or at `/dashboard/sites`.
5. For read-only dashboard access to production data, create a read-only Postgres role (`okur_reader`) with `SELECT` privileges on `sites`, `pageviews`, and `events` only (never `salts`), and point `DATABASE_READONLY_URL` to it.
6. Take a monthly `pg_dump` backup outside this repository:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --file="okur-backup-$(date +%Y-%m).dump"
   ```

See [docs/integration.md](./docs/integration.md) for drop-in snippets (Next.js App Router, Astro, plain HTML, article markup, custom events, and `/privacy` copy).
