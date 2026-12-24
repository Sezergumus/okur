// SPDX-License-Identifier: AGPL-3.0-only
import Link from "next/link";
import { Notice } from "@/components/dashboard/Notice";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

export default function NotFoundPage() {
  // With the dashboard off, this server should not say what it is
  if (!isDashboardEnabled()) {
    return (
      <main className="bare">
        <p>404, not found</p>
      </main>
    );
  }

  return (
    <Notice
      page="not-found"
      title="Nothing down here."
      actions={
        <Link href="/dashboard" className="btn">
          Back to the overview
        </Link>
      }
    >
      <p>This page does not exist, or its records have been deleted.</p>
    </Notice>
  );
}
