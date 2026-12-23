// SPDX-License-Identifier: AGPL-3.0-only
// All Postgres driver usage in Okur Analytics is isolated inside src/db/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

declare global {
  var __okurWritePool: Pool | undefined;
  var __okurReadPool: Pool | undefined;
  var __okurEnvLoaded: boolean | undefined;
}

const currentDir =
  typeof __dirname === "string" ? __dirname : path.dirname(fileURLToPath(import.meta.url));

/**
 * Loads local .env files for CLI scripts (db:migrate, db:seed-demo, test:e2e)
 * that run outside Next.js. Existing process.env values are never overwritten.
 */
export function loadLocalEnvFiles(): void {
  if (globalThis.__okurEnvLoaded || process.env.VERCEL_ENV === "production") {
    return;
  }
  globalThis.__okurEnvLoaded = true;

  const collectorRoot = path.resolve(currentDir, "../..");
  const repoRoot = path.resolve(collectorRoot, "../..");
  const candidates = [
    path.join(collectorRoot, ".env.local"),
    path.join(collectorRoot, ".env"),
    path.join(repoRoot, ".env.local"),
    path.join(repoRoot, ".env"),
  ];

  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(envPath);
      }
    } catch {
      // Ignore unreadable env files; missing required vars will surface clearly below.
    }
  }
}

function createPool(connectionString: string, max: number): Pool {
  const pool = new Pool({
    connectionString,
    max,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  // Prevent unhandled error crashes when Neon scales to zero and closes idle sockets.
  pool.on("error", (err) => {
    console.error("[okur/db] idle pool error:", err.message);
  });
  return pool;
}

export function getWritePool(): Pool {
  if (!globalThis.__okurWritePool) {
    loadLocalEnvFiles();
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not configured.");
    }
    globalThis.__okurWritePool = createPool(url, 5);
  }
  return globalThis.__okurWritePool;
}

export function getReadOnlyPool(): Pool {
  if (!globalThis.__okurReadPool) {
    loadLocalEnvFiles();
    const url = process.env.DATABASE_READONLY_URL;
    if (!url) {
      if (!process.env.DATABASE_URL) {
        throw new Error("Neither DATABASE_READONLY_URL nor DATABASE_URL is configured.");
      }
      // Single-URL deployments (e.g. the Vercel button) share the primary pool.
      return getWritePool();
    }
    globalThis.__okurReadPool = createPool(url, 4);
  }
  return globalThis.__okurReadPool;
}

export async function closePools(): Promise<void> {
  const closing: Promise<void>[] = [];
  if (globalThis.__okurWritePool) {
    closing.push(globalThis.__okurWritePool.end());
    globalThis.__okurWritePool = undefined;
  }
  if (globalThis.__okurReadPool) {
    closing.push(globalThis.__okurReadPool.end());
    globalThis.__okurReadPool = undefined;
  }
  await Promise.all(closing);
}
