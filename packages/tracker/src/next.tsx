// SPDX-License-Identifier: MIT
"use client";

import type { ReactElement } from "react";
import {
  OkurArticle,
  OkurEnd,
  OkurScript as ReactOkurScript,
  flush,
  track,
  useOkur,
  type OkurArticleProps,
  type OkurEndProps,
  type OkurScriptProps,
} from "./react";

/**
 * Next.js App Router tracker component.
 * Uses a slightly longer default SPA scan delay (80 ms) to allow streamed
 * App Router article content to settle before counting words and sections.
 */
export function OkurScript({ spaScanDelayMs = 80, ...props }: OkurScriptProps): ReactElement {
  return <ReactOkurScript {...props} spaScanDelayMs={spaScanDelayMs} />;
}

export { OkurArticle, OkurEnd, flush, track, useOkur };
export type { OkurArticleProps, OkurEndProps, OkurScriptProps };
