// SPDX-License-Identifier: AGPL-3.0-only
import { headers } from "next/headers";
import type { DashboardSite } from "@/db/dashboard";
import { EmptySite } from "./EmptySite";
import { Sky } from "./Sky";

/** Stands in for every page of a site that has never had a visit. */
export async function EmptySitePage({ site }: { site: DashboardSite }) {
  const host = process.env.OKUR_COLLECTOR_HOST?.trim() || (await headers()).get("host") || "";
  return (
    <main id="main">
      <Sky page="empty" />
      <EmptySite
        site={{ id: site.id, name: site.name, domain: site.domains[0] ?? site.name }}
        collectorHost={host}
      />
    </main>
  );
}
