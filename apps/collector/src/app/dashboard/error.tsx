// SPDX-License-Identifier: AGPL-3.0-only
"use client";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="okur-block" role="alert">
      <h1 className="okur-block-title">This page could not be loaded</h1>
      <p className="okur-muted">
        The collector could not read from PostgreSQL. Check that the database is running, then try
        again. Details are in the server log.
      </p>
      <button type="button" className="okur-btn okur-btn-primary" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
