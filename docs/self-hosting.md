# Self-hosting Okur

## Use the published image

[docker/compose.yml](../docker/compose.yml) starts PostgreSQL 16 and Okur from the image on GitHub. There is nothing to clone or build.

```bash
mkdir okur && cd okur
curl -o compose.yml https://raw.githubusercontent.com/Sezergumus/okur/main/docker/compose.yml
echo "OKUR_DASHBOARD_PASSWORD=choose-a-strong-password" > .env
docker compose up -d
```

Open `http://localhost:3000/login`. To update later, run `docker compose pull && docker compose up -d`. To stay on one release, add `OKUR_VERSION=0.1.1` to `.env`.

The notes below about passwords, the public host and the HTTPS proxy apply to this setup too.

## Build from source with Docker Compose

Run both PostgreSQL 16 and the Okur collector + password-protected dashboard with one command:

```bash
OKUR_DASHBOARD_PASSWORD="choose-a-strong-password" docker compose up -d --build
```

Before exposing the collector to the internet:

- Set `POSTGRES_PASSWORD` and `OKUR_READER_PASSWORD` (URL-safe characters) **before the first start**; they are applied only when the database volume is created. Postgres is published on `127.0.0.1` only.
- Set `OKUR_COLLECTOR_HOST` to your public host so generated snippets are correct.
- Put the collector behind an HTTPS reverse proxy (Caddy, nginx, Traefik) that sets `X-Forwarded-For` and `X-Forwarded-Proto`. Login throttling, visitor hashes, and secure cookies rely on them. Bind the collector port so it is reachable only through the proxy.
- Countries are recorded only when the proxy sends `cf-ipcountry` or `x-vercel-ip-country`.

- On boot, [docker/entrypoint.sh](../docker/entrypoint.sh) runs pending SQL migrations automatically and upserts sites from `/app/okur.yml` if mounted.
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
3. **Declarative `okur.yml` (`pnpm site:sync`, upsert-only):** Copy [okur.example.yml](../okur.example.yml) to `okur.yml` and run `pnpm site:sync`. Sync strictly creates and updates sites. Removing a site from `okur.yml` **never** deletes it from PostgreSQL, protecting historical pageviews and events from `ON DELETE CASCADE`.

### Local Development Origins

For testing locally against a site whose production domains do not include `localhost`, either add `localhost` to that site's allowed domains or set `ALLOW_LOCALHOST_ORIGIN=1` in `apps/collector/.env.local` (automatically ignored when `VERCEL_ENV=production`).

### Site Config Fields

- `readingWpm` (default `230`, range `80..600`): reading speed used to compute read vs. skim thresholds at query time.
- `sections` (optional): path prefixes shown as segmented section filters in Overview, Visitors, and `Cmd+K`. Leave empty to hide the section switcher.
- `articlePrefixes` / `sections[].isArticle` (optional): any page with `data-okur-article` (`words > 0`) automatically appears under **Articles**; prefixes can optionally include paths even before word counts are recorded.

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

See [docs/integration.md](./integration.md) for drop-in snippets (Next.js App Router, Astro, plain HTML, article markup, custom events, and `/privacy` copy).
