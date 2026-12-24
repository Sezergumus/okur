# SPDX-License-Identifier: AGPL-3.0-only
# Multi-stage production Dockerfile for Okur Analytics collector & dashboard.
# Build from repository root:
#   docker build -t okur-analytics .

# The build runs on the machine's own processor: its output is plain JavaScript that every
# platform shares, and emulating ARM is slow and sometimes crashes.
FROM --platform=$BUILDPLATFORM node:24-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack install --global pnpm@10.34.10

FROM base AS builder
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/tracker/package.json ./packages/tracker/
COPY apps/collector/package.json ./apps/collector/

RUN pnpm install --frozen-lockfile

COPY packages/tracker ./packages/tracker
COPY apps/collector ./apps/collector

ENV NEXT_TELEMETRY_DISABLED=1
ENV OKUR_STANDALONE=1
RUN pnpm build

# Bundle lightweight standalone CLI runners for container startup (migrate, site-sync, prune)
# so the production image stays minimal without tsx/typescript devDependencies.
RUN mkdir -p apps/collector/dist/cli \
 && pnpm --filter okur exec esbuild ../../apps/collector/src/cli/db-migrate.ts \
      --bundle --platform=node --target=node24 --format=cjs \
      --outfile=../../apps/collector/dist/cli/migrate.cjs \
 && pnpm --filter okur exec esbuild ../../apps/collector/src/cli/site-sync.ts \
      --bundle --platform=node --target=node24 --format=cjs \
      --outfile=../../apps/collector/dist/cli/site-sync.cjs \
 && pnpm --filter okur exec esbuild ../../apps/collector/src/cli/db-prune.ts \
      --bundle --platform=node --target=node24 --format=cjs \
      --outfile=../../apps/collector/dist/cli/db-prune.cjs

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 okur

COPY --from=builder --chown=okur:nodejs /app/apps/collector/.next/standalone ./
COPY --from=builder --chown=okur:nodejs /app/apps/collector/.next/static ./apps/collector/.next/static
COPY --from=builder --chown=okur:nodejs /app/apps/collector/public ./apps/collector/public
COPY --from=builder --chown=okur:nodejs /app/apps/collector/migrations ./apps/collector/migrations
COPY --from=builder --chown=okur:nodejs /app/apps/collector/dist/cli ./apps/collector/dist/cli
COPY --chown=okur:nodejs docker/entrypoint.sh /app/entrypoint.sh

RUN chmod +x /app/entrypoint.sh

USER okur
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/app/entrypoint.sh"]
