// SPDX-License-Identifier: AGPL-3.0-only
import { isbot } from "isbot";

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  const trimmed = userAgent.trim();
  if (trimmed.length === 0) return true;
  return isbot(trimmed);
}
