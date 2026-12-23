# Contributing to Okur Analytics

Thank you for helping improve **Okur Analytics**! We value small, focused, well-tested changes that preserve the project's privacy guarantees, data honesty, and Paper & Ink design craft.

## Before You Start

1. **Contributor License Agreement (CLA):** By opening a Pull Request, you agree to the terms of [CLA.md](./CLA.md). Please check the CLA confirmation box in the PR template.
2. **Split License & SPDX Headers:**
   - Every source file under `packages/tracker/` uses `// SPDX-License-Identifier: MIT`.
   - Every source file under `apps/collector/`, `website/`, `docker/`, and migrations uses `SPDX-License-Identifier: AGPL-3.0-only`.
3. **Tracker Size Budget:** `packages/tracker/dist/okur.js` must stay strictly **under 3,072 bytes gzipped** (`pnpm build:tracker` fails automatically if exceeded).
4. **PostgreSQL Isolation:** All `pg` usage stays strictly inside `apps/collector/src/db/`. Use standard PostgreSQL SQL and plain numbered files under `apps/collector/migrations/`.
5. **Privacy & Brand Rules:**
   - Never store raw IP addresses, cookies, or cross-day visitor identifiers.
   - Keep the read-only `okur_reader` role isolated from the `salts` table.
   - Compute medians and read/skim outcomes from raw rows — never average daily medians.

## Local Development

Requirements: Node 24+, pnpm 10.26+, Docker.

```bash
pnpm install
docker compose up -d postgres
cp .env.example apps/collector/.env.local
pnpm db:migrate
pnpm db:seed-demo
pnpm dev
```

## Verification Checklist

Run these before opening a Pull Request:

```bash
pnpm typecheck
pnpm test
pnpm build
```

If you modified SQL migrations, ingestion, or dashboard queries, also run the Postgres end-to-end suite against a local database:

```bash
pnpm test:e2e
```
