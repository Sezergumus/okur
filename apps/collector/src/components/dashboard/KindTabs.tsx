// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import type { VisitorKind } from "@/db/dashboard";
import { formatNumber } from "@/lib/format";

/** Chooses which visitors are listed. The numbers count everyone, not only the rows on screen. */
export function KindTabs({ kind, counts }: { kind: VisitorKind; counts: Record<VisitorKind, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(kind);

  return (
    <div className="tabs" id="vKind" role="group" aria-label="Show" aria-busy={pending}>
      {(
        [
          ["all", "Everyone"],
          ["readers", "Readers"],
          ["events", "Did something"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={shown === key}
          onClick={() => {
            const next = new URLSearchParams(params.toString());
            next.delete("show");
            if (key === "all") next.delete("kind");
            else next.set("kind", key);
            startTransition(() => {
              setShown(key);
              router.push(`${pathname}?${next.toString()}`, { scroll: false });
            });
          }}
        >
          {label}
          <small>{formatNumber(counts[key])}</small>
        </button>
      ))}
    </div>
  );
}
