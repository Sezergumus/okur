// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { listDashboardSites, type DashboardSite } from "@/db/dashboard";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isDashboardEnabled()) {
    notFound();
  }

  // A failed connection is reported by the page itself (setup instructions).
  let sites: DashboardSite[] = [];
  try {
    sites = await listDashboardSites();
  } catch {
    sites = [];
  }

  return (
    <div className="okur-app">
      <Suspense fallback={<aside className="okur-sidebar" />}>
        <Sidebar sites={sites} />
      </Suspense>
      <Suspense fallback={null}>
        <CommandPalette sites={sites} />
      </Suspense>
      <div className="okur-main">{children}</div>
    </div>
  );
}
