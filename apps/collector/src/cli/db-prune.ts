// SPDX-License-Identifier: AGPL-3.0-only
// CLI: pnpm db:prune [--days 365] [--dry-run]
import { closePools, loadLocalEnvFiles } from "@/db/client";
import { DEFAULT_RETENTION_DAYS, parseRetentionDays, pruneOldAnalytics } from "@/db/prune";

function parseArgs(argv: string[]): { days?: number; dryRun: boolean; help: boolean } {
  let days: number | undefined;
  let dryRun = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (token === "--help" || token === "-h") {
      help = true;
    } else if (token === "--dry-run") {
      dryRun = true;
    } else if (token === "--days") {
      const next = argv[++i];
      if (next) days = parseRetentionDays(next, DEFAULT_RETENTION_DAYS);
    }
  }
  return { days, dryRun, help };
}

async function main(): Promise<void> {
  loadLocalEnvFiles();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(`Usage: pnpm db:prune [--days 365] [--dry-run]

Deletes raw pageviews and events older than the retention window (default: OKUR_RETENTION_DAYS or 365)
and cleans up stale daily visitor salts older than 2 UTC days.

Options:
  --days <n>    Retention window in days (1 to 3650, default 365)
  --dry-run     Print counts that would be deleted without modifying data
  -h, --help    Show this help`);
    return;
  }

  const result = await pruneOldAnalytics({
    retentionDays: args.days,
    dryRun: args.dryRun,
  });

  const verb = result.dryRun ? "Would delete" : "Deleted";
  console.log(
    `${verb} records older than ${result.retentionDays}d (cutoff ${result.cutoffIso}): ` +
      `${result.deletedPageviews} pageviews, ${result.deletedEvents} events, ${result.deletedSalts} stale salts.`
  );
}

main()
  .catch((err) => {
    console.error("Prune failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePools());
