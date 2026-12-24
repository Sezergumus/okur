// SPDX-License-Identifier: AGPL-3.0-only
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { Hint } from "@/components/dashboard/Hint";
import { TopBar } from "@/components/dashboard/TopBar";
import { listDashboardSites, type DashboardSite } from "@/db/dashboard";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const mode = await requireDashboardPageAccess();

  // A failed connection is reported by the page itself (setup instructions).
  let sites: DashboardSite[] = [];
  try {
    sites = await listDashboardSites();
  } catch {
    sites = [];
  }

  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      {/* Every page here is dynamic, so these can read the address without a Suspense boundary */}
      <TopBar sites={sites} mode={mode} />
      {children}
      <footer>
        <p>
          Koru guards. <em>Okur</em> reads.
        </p>
      </footer>
      <Hint />
      <CommandPalette sites={sites} mode={mode} />
    </>
  );
}
