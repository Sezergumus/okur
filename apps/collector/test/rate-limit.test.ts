// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { FailureLimiter, loginClientKey } from "@/lib/rate-limit";

describe("login failure limiter", () => {
  it("blocks a client after too many failures and recovers after the window", () => {
    const limiter = new FailureLimiter(3, 60_000);
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.retryAfterSec("a", 1_000)).toBe(0);
      limiter.recordFailure("a", 1_000);
    }
    expect(limiter.retryAfterSec("a", 1_000)).toBe(60);
    expect(limiter.retryAfterSec("b", 1_000)).toBe(0);
    expect(limiter.retryAfterSec("a", 61_000)).toBe(0);
  });

  it("clears failures after a successful login and bounds tracked clients", () => {
    const limiter = new FailureLimiter(1, 60_000, 2);
    limiter.recordFailure("a", 0);
    limiter.reset("a");
    expect(limiter.retryAfterSec("a", 0)).toBe(0);

    limiter.recordFailure("a", 0);
    limiter.recordFailure("b", 0);
    limiter.recordFailure("c", 0);
    expect(limiter.retryAfterSec("a", 0)).toBe(0);
    expect(limiter.retryAfterSec("c", 0)).toBe(60);
  });

  it("keys clients by the proxy-appended hop rather than forged ones", () => {
    expect(loginClientKey(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe(
      "203.0.113.9"
    );
    expect(loginClientKey(new Headers())).toBe("unknown");
  });
});
