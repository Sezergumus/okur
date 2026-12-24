// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import type { DashboardSite } from "@/db/dashboard";
import type { DashboardMode } from "@/lib/dashboard-guard";
import { Pick } from "./Pick";
import { QuickLink } from "./QuickLink";
import { ThemeButton } from "./ThemeButton";

const NAV = [
  { href: "/dashboard", label: "Overview", match: ["/dashboard"] },
  {
    href: "/dashboard/articles",
    label: "Articles",
    match: ["/dashboard/articles", "/dashboard/article"],
  },
  {
    href: "/dashboard/visitors",
    label: "Visitors",
    match: ["/dashboard/visitors", "/dashboard/visitor"],
  },
  { href: "/dashboard/sites", label: "Sites", match: ["/dashboard/sites"] },
];

export async function signOut(): Promise<void> {
  await fetch("/api/dashboard/auth", { method: "DELETE" }).catch(() => {});
  window.location.assign("/login");
}

export function TopBar({ sites, mode }: { sites: DashboardSite[]; mode: DashboardMode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [shortcut, setShortcut] = useState("Ctrl K");

  useEffect(() => {
    if (/mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent)) setShortcut("⌘ K");
  }, []);

  const siteId = params.get("site") ?? sites[0]?.id ?? "";
  const [, startTransition] = useTransition();
  const [shownSite, setShownSite] = useOptimistic(siteId);
  const query = (() => {
    const q = new URLSearchParams();
    for (const key of ["site", "days", "section"]) {
      const value = params.get(key);
      if (value) q.set(key, value);
    }
    const text = q.toString();
    return text ? `?${text}` : "";
  })();

  const switchSite = (next: string) => {
    const q = new URLSearchParams({ site: next });
    const days = params.get("days");
    if (days) q.set("days", days);
    // A page about one article or one visitor has no counterpart on another site
    const home = NAV.some((item) => item.href === pathname) ? pathname : "/dashboard";
    startTransition(() => {
      setShownSite(next);
      router.push(`${home}?${q.toString()}`);
    });
  };

  return (
    <header className="top">
      <QuickLink className="wordmark" href={`/dashboard${query}`}>
        Okur
      </QuickLink>
      {sites.length > 0 && (
        <Pick
          className="site"
          label="Site"
          value={sites.some((s) => s.id === shownSite) ? shownSite : sites[0]!.id}
          options={sites.map((site) => ({ value: site.id, label: site.domains[0] ?? site.name }))}
          onPick={switchSite}
        />
      )}
      <nav aria-label="Dashboard">
        {NAV.map((item) => (
          <QuickLink
            key={item.href}
            href={`${item.href}${query}`}
            aria-current={item.match.includes(pathname) ? "page" : undefined}
          >
            {item.label}
          </QuickLink>
        ))}
      </nav>
      <div className="tools">
        <button
          type="button"
          className="find"
          onClick={() => window.dispatchEvent(new CustomEvent("okur:open-palette"))}
        >
          Search <kbd>{shortcut}</kbd>
        </button>
        {mode === "protected" && (
          <button type="button" className="sign-out" onClick={() => void signOut()}>
            Sign out
          </button>
        )}
        <ThemeButton />
      </div>
    </header>
  );
}
