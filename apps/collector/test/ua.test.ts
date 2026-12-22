// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { isBotUserAgent } from "@/lib/bot";
import { parseUserAgent } from "@/lib/ua";

describe("parseUserAgent", () => {
  it("detects desktop Chrome on macOS", () => {
    const ua =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    expect(parseUserAgent(ua)).toEqual({
      device: "desktop",
      browser: "Chrome",
      os: "macOS",
    });
  });

  it("detects Edge on Windows before Chrome", () => {
    const ua =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
    expect(parseUserAgent(ua)).toEqual({
      device: "desktop",
      browser: "Edge",
      os: "Windows",
    });
  });

  it("detects mobile Safari on iPhone", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
    expect(parseUserAgent(ua)).toEqual({
      device: "mobile",
      browser: "Safari",
      os: "iOS",
    });
  });

  it("detects tablet on iPad", () => {
    const ua =
      "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    expect(parseUserAgent(ua)).toEqual({
      device: "tablet",
      browser: "Safari",
      os: "iOS",
    });
  });

  it("detects mobile Firefox on Android", () => {
    const ua = "Mozilla/5.0 (Android 15; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0";
    expect(parseUserAgent(ua)).toEqual({
      device: "mobile",
      browser: "Firefox",
      os: "Android",
    });
  });

  it("detects Android tablet when Mobile token is absent", () => {
    const ua =
      "Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    expect(parseUserAgent(ua)).toEqual({
      device: "tablet",
      browser: "Chrome",
      os: "Android",
    });
  });

  it("detects Linux desktop Firefox", () => {
    const ua = "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0";
    expect(parseUserAgent(ua)).toEqual({
      device: "desktop",
      browser: "Firefox",
      os: "Linux",
    });
  });
});

describe("isBotUserAgent", () => {
  it("flags known crawlers and empty user agents", () => {
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(
      true
    );
    expect(isBotUserAgent("curl/8.7.1")).toBe(true);
  });

  it("allows standard browser user agents", () => {
    expect(
      isBotUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      )
    ).toBe(false);
  });
});
