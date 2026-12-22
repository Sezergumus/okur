// SPDX-License-Identifier: AGPL-3.0-only
import { notFound } from "next/navigation";
import { EmptyMascot } from "@/components/dashboard/EmptyMascot";
import { PageToolbar } from "@/components/dashboard/PageToolbar";
import { SitesManager } from "@/components/dashboard/SitesManager";
import { hasWriteDatabase, listSitesAnyPool } from "@/db/sites";
import { isDashboardEnabled } from "@/lib/dashboard-guard";
import { isLocalhostOriginEnvEnabled } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function DashboardSitesPage() {
  if (!isDashboardEnabled()) {
    notFound();
  }

  let sites;
  try {
    sites = await listSitesAnyPool();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database connection failed.";
    return (
      <>
        <PageToolbar eyebrow="Configuration" title="Sites" showDays={false} />
        <section className="okur-block">
          <EmptyMascot size="lg" title="Database connection required">
            <p className="okur-muted">{message}</p>
          </EmptyMascot>
        </section>
      </>
    );
  }

  return (
    <>
      <PageToolbar eyebrow="Configuration & onboarding" title="Sites" showDays={false} />
      <SitesManager
        initialSites={sites}
        writable={hasWriteDatabase()}
        initialCollectorHost={process.env.OKUR_COLLECTOR_HOST?.trim() || null}
        allowLocalhostEnv={isLocalhostOriginEnvEnabled()}
      />
    </>
  );
}
