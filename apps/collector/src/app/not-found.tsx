// SPDX-License-Identifier: AGPL-3.0-only
import Link from "next/link";
import { EmptyMascot } from "@/components/dashboard/EmptyMascot";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

export default function NotFoundPage() {
  const dashboardOpen = isDashboardEnabled();

  if (!dashboardOpen) {
    return (
      <main className="okur-notfound-minimal">
        <p className="okur-mono">404 · Not found</p>
      </main>
    );
  }

  return (
    <main className="okur-notfound">
      <EmptyMascot
        size="lg"
        title="Nothing down this tunnel"
      >
        <p>
          The page or reading record you requested does not exist in this collector.
        </p>
        <p style={{ marginTop: 14 }}>
          <Link href="/dashboard" className="okur-btn">
            Back to Overview
          </Link>
        </p>
      </EmptyMascot>
    </main>
  );
}
