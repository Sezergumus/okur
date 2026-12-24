// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import Link, { useLinkStatus } from "next/link";
import { useState } from "react";

function Waiting() {
  const { pending } = useLinkStatus();
  return pending ? <span className="waiting" /> : null;
}

/** A link that fetches its page as soon as the pointer or the focus reaches it, so the click feels immediate. */
export function QuickLink({
  children,
  onPointerEnter,
  onFocus,
  ...props
}: React.ComponentProps<typeof Link>) {
  const [near, setNear] = useState(false);
  return (
    <Link
      {...props}
      prefetch={near ? true : false}
      onPointerEnter={(e) => {
        setNear(true);
        onPointerEnter?.(e);
      }}
      onFocus={(e) => {
        setNear(true);
        onFocus?.(e);
      }}
    >
      {children}
      <Waiting />
    </Link>
  );
}
