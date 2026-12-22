// SPDX-License-Identifier: AGPL-3.0-only

export type DeviceKind = "mobile" | "tablet" | "desktop";

export interface ParsedUserAgent {
  device: DeviceKind;
  browser: string;
  os: string;
}

export function parseUserAgent(ua: string | null | undefined): ParsedUserAgent {
  const input = (ua ?? "").trim();
  if (!input) {
    return { device: "desktop", browser: "Other", os: "Other" };
  }

  let device: DeviceKind = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(input)) {
    device = "tablet";
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(input)) {
    device = "mobile";
  }

  let os = "Other";
  if (/iphone|ipad|ipod/i.test(input)) {
    os = "iOS";
  } else if (/android/i.test(input)) {
    os = "Android";
  } else if (/cros/i.test(input)) {
    os = "ChromeOS";
  } else if (/windows nt|win64|win32/i.test(input)) {
    os = "Windows";
  } else if (/mac os x|macintosh/i.test(input)) {
    os = "macOS";
  } else if (/linux/i.test(input)) {
    os = "Linux";
  }

  let browser = "Other";
  if (/edg(?:a|ios)?\//i.test(input)) {
    browser = "Edge";
  } else if (/opr\/|opera/i.test(input)) {
    browser = "Opera";
  } else if (/samsungbrowser\//i.test(input)) {
    browser = "Samsung Internet";
  } else if (/firefox\/|fxios\//i.test(input)) {
    browser = "Firefox";
  } else if (/chrome\/|crios\//i.test(input)) {
    browser = "Chrome";
  } else if (/safari\//i.test(input) && /version\//i.test(input)) {
    browser = "Safari";
  } else if (/safari\//i.test(input) && os === "iOS") {
    browser = "Safari";
  }

  return { device, browser, os };
}
