// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Notice } from "@/components/dashboard/Notice";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Notice
      page="error"
      title="This page could not be loaded."
      actions={
        <button type="button" className="btn" onClick={reset}>
          Try again
        </button>
      }
    >
      <p role="alert">
        Okur could not read from PostgreSQL. Check that the database is running, then try again. Details are
        in the server log.
      </p>
    </Notice>
  );
}
