// SPDX-License-Identifier: AGPL-3.0-only
import { Suspense } from "react";
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { listDashboardSites, type DashboardSite } from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const dashboardMode = await requireDashboardPageAccess();

  // A failed connection is reported by the page itself (setup instructions).
  let sites: DashboardSite[] = [];
  try {
    sites = await listDashboardSites();
  } catch {
    sites = [];
  }

  return (
    <div className="okur-app">
      <a href="#main-content" className="okur-skip-link">
        Skip to content
      </a>
      <Suspense fallback={<aside className="okur-sidebar" />}>
        <Sidebar sites={sites} mode={dashboardMode} />
      </Suspense>
      <Suspense fallback={null}>
        <CommandPalette sites={sites} />
      </Suspense>
      <main id="main-content" className="okur-main">
        {children}
      </main>
    </div>
  );
}
