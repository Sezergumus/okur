// SPDX-License-Identifier: AGPL-3.0-only
import { Notice } from "@/components/dashboard/Notice";
import { SitesManager } from "@/components/dashboard/SitesManager";
import { Sky } from "@/components/dashboard/Sky";
import { getSitesPulse } from "@/db/dashboard";
import { hasWriteDatabase, listSitesAnyPool } from "@/db/sites";
import { requireDashboardPageAccess } from "@/lib/dashboard-session";
import { firstParam } from "@/lib/format";
import { isLocalhostOriginEnvEnabled } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface SitesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardSitesPage({ searchParams }: SitesPageProps) {
  await requireDashboardPageAccess();
  const params = await searchParams;

  let sites;
  try {
    sites = await listSitesAnyPool();
  } catch (err) {
    return (
      <Notice page="no-database" title="Waiting for the database.">
        <p>
          Okur could not read the list of sites. The database said:{" "}
          <code>{err instanceof Error ? err.message : "connection failed"}</code>
        </p>
      </Notice>
    );
  }
  // The lamps are a courtesy; setup has to work without them
  const pulse = await getSitesPulse().catch(() => ({}));

  return (
    <main id="main">
      <Sky page="sites" />
      <SitesManager
        initialSites={sites}
        pulse={pulse}
        writable={hasWriteDatabase()}
        initialCollectorHost={process.env.OKUR_COLLECTOR_HOST?.trim() || null}
        allowLocalhostEnv={isLocalhostOriginEnvEnabled()}
        requestedSite={firstParam(params.site) ?? null}
        startNew={firstParam(params.new) === "1"}
      />
    </main>
  );
}
