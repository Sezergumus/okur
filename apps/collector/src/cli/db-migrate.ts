// SPDX-License-Identifier: AGPL-3.0-only
// CLI: pnpm db:migrate
import { closePools } from "@/db/client";
import { runMigrations } from "@/db/migrate";

async function main(): Promise<void> {
  const applied = await runMigrations();
  if (applied.length === 0) {
    console.log("Database schema is already up to date.");
  } else {
    console.log(`Applied migrations: ${applied.join(", ")}`);
  }
}

main()
  .catch((err) => {
    console.error("Migration failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePools());
