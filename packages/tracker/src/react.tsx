// SPDX-License-Identifier: MIT
"use client";

import { useEffect, type ComponentPropsWithoutRef, type ReactElement } from "react";
import { flush, initOkur, track } from "./core";

export interface OkurScriptProps {
  /** Registered Okur site ID. */
  site: string;
  /** Collector ingestion URL, e.g. "https://analytics.example.com/api/e". */
  endpoint: string;
  /** Respect Do Not Track and Global Privacy Control browser signals. */
  respectDnt?: boolean;
  /** Log tracker payloads to console.debug (also enabled via ?okur_debug=1). */
  debug?: boolean;
  /** Delay before scanning article DOM after SPA route changes (ms). */
  spaScanDelayMs?: number;
}

export function OkurScript({
  site,
  endpoint,
  respectDnt,
  debug,
  spaScanDelayMs,
}: OkurScriptProps): null {
  useEffect(() => {
    const instance = initOkur({
      site,
      endpoint,
      respectDnt,
      debug,
      spaScanDelayMs,
    });
    return () => {
      instance.destroy();
    };
  }, [site, endpoint, respectDnt, debug, spaScanDelayMs]);

  return null;
}

export interface OkurArticleProps extends ComponentPropsWithoutRef<"article"> {
  /** Optional build-time word count override (skips DOM text counting). */
  words?: number;
}

export function OkurArticle({ words, children, ...rest }: OkurArticleProps): ReactElement {
  return (
    <article
      {...rest}
      data-okur-article=""
      data-okur-words={words !== undefined && words > 0 ? String(Math.round(words)) : undefined}
    >
      {children}
    </article>
  );
}

export type OkurEndProps = ComponentPropsWithoutRef<"div">;

export function OkurEnd(props: OkurEndProps): ReactElement {
  return <div aria-hidden="true" {...props} data-okur-end="" />;
}

export function useOkur(): { track: typeof track; flush: typeof flush } {
  return { track, flush };
}

export { flush, track };
