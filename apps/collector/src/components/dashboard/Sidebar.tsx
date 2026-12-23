// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { BookOpen, Globe, LayoutGrid, Lock, LogOut, Search, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { DashboardSite } from "@/db/dashboard";
import type { DashboardMode } from "@/lib/dashboard-guard";
import { MascotStamp } from "./MascotStamp";
import { SiteSelect } from "./SiteSelect";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid, match: ["/dashboard"] },
  {
    href: "/dashboard/articles",
    label: "Articles",
    icon: BookOpen,
    match: ["/dashboard/articles", "/dashboard/article"],
  },
  {
    href: "/dashboard/visitors",
    label: "Visitors",
    icon: Users,
    match: ["/dashboard/visitors", "/dashboard/visitor"],
  },
  {
    href: "/dashboard/sites",
    label: "Sites",
    icon: Globe,
    match: ["/dashboard/sites"],
  },
] as const;

export function Sidebar({
  sites,
  mode = "local",
}: {
  sites: DashboardSite[];
  mode?: DashboardMode;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [shortcutLabel, setShortcutLabel] = useState("⌘K");

  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || "";
    if (!/mac|iphone|ipad|ipod/i.test(platform)) {
      setShortcutLabel("Ctrl K");
    }
  }, []);

  const handleLogout = async () => {
    await fetch("/api/dashboard/auth", { method: "DELETE" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  const siteId = params.get("site") ?? sites[0]?.id ?? "";
  const days = params.get("days");
  const section = params.get("section");

  const query = (extra: Record<string, string> = {}) => {
    const q = new URLSearchParams();
    if (siteId) q.set("site", siteId);
    if (days) q.set("days", days);
    if (section) q.set("section", section);
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    const s = q.toString();
    return s ? `?${s}` : "";
  };

  return (
    <aside className="okur-sidebar">
      <div className="okur-side-brand">
        <Link href={`/dashboard${query()}`} className="okur-brand-link">
          <MascotStamp size={28} className="okur-brand-stamp" />
          <span className="okur-wordmark">
            <span className="okur-wordmark-mark">Okur</span>
          </span>
        </Link>
      </div>

      <div className="okur-side-site">
        {sites.length > 0 && (
          <SiteSelect
            sites={sites}
            value={siteId}
            onChange={(next) => {
              const q = new URLSearchParams();
              q.set("site", next);
              if (days) q.set("days", days);
              router.push(`/dashboard?${q.toString()}`);
            }}
          />
        )}
        <button
          type="button"
          className="okur-cmdk-trigger"
          onClick={() => window.dispatchEvent(new CustomEvent("okur:open-palette"))}
          aria-label="Open command palette"
        >
          <Search size={14} aria-hidden="true" />
          <span>Jump or filter…</span>
          <kbd className="okur-kbd">{shortcutLabel}</kbd>
        </button>
      </div>

      <nav className="okur-side-nav" aria-label="Dashboard">
        {NAV.map((item) => {
          const active = (item.match as readonly string[]).includes(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={`${item.href}${query()}`}
              className="okur-side-link"
              aria-current={active ? "page" : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="okur-side-foot">
        <ThemeToggle />
        <div className="okur-side-status-row">
          <p className="okur-side-note">
            <Lock size={12} aria-hidden="true" />
            {mode === "protected" ? "Protected session" : "Local, read-only"}
          </p>
          {mode === "protected" && (
            <button
              type="button"
              className="okur-side-logout"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={12} aria-hidden="true" />
              Sign out
            </button>
          )}
        </div>
        <p className="okur-side-note okur-side-motto">Koru guards, Okur reads.</p>
      </div>
    </aside>
  );
}
