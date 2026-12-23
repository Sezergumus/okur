// SPDX-License-Identifier: AGPL-3.0-only
// Small in-memory limiter for failed dashboard logins. State is per process, so
// on serverless platforms it slows guessing down rather than enforcing an exact cap.

export const MAX_LOGIN_FAILURES = 10;
export const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_TRACKED_CLIENTS = 5_000;

interface FailureWindow {
  count: number;
  resetAtMs: number;
}

export class FailureLimiter {
  private readonly windows = new Map<string, FailureWindow>();

  constructor(
    private readonly maxFailures: number = MAX_LOGIN_FAILURES,
    private readonly windowMs: number = LOGIN_WINDOW_MS,
    private readonly maxClients: number = MAX_TRACKED_CLIENTS
  ) {}

  /** Seconds until the client may retry, or 0 when it is not blocked. */
  retryAfterSec(client: string, nowMs: number = Date.now()): number {
    const entry = this.windows.get(client);
    if (!entry) return 0;
    if (entry.resetAtMs <= nowMs) {
      this.windows.delete(client);
      return 0;
    }
    return entry.count >= this.maxFailures ? Math.ceil((entry.resetAtMs - nowMs) / 1000) : 0;
  }

  recordFailure(client: string, nowMs: number = Date.now()): void {
    const entry = this.windows.get(client);
    if (entry && entry.resetAtMs > nowMs) {
      entry.count += 1;
      return;
    }
    this.windows.delete(client);
    if (this.windows.size >= this.maxClients) {
      // Maps iterate in insertion order, so the first key is the oldest window.
      const oldest = this.windows.keys().next().value;
      if (oldest !== undefined) this.windows.delete(oldest);
    }
    this.windows.set(client, { count: 1, resetAtMs: nowMs + this.windowMs });
  }

  reset(client: string): void {
    this.windows.delete(client);
  }
}

/**
 * Uses the last X-Forwarded-For hop: it is appended by the proxy closest to the
 * collector, while earlier hops can be forged by the client.
 */
export function loginClientKey(headers: Headers): string {
  const hops = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);
  return hops[hops.length - 1] ?? headers.get("x-real-ip")?.trim() ?? "unknown";
}
